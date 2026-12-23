package changetypes

import (
	"encoding/json"
	"testing"

	"github.com/SigNoz/signoz/pkg/errors"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestPostableChangesUnmarshalJSON(t *testing.T) {
	testCases := []struct {
		name    string
		body    string
		wantErr bool
	}{
		{name: "AllFields_Accepted", body: `{"kind":"deployment","start":1000,"end":2000,"filter":{"expression":"signal = 'traces'"},"orderBy":{"key":{"name":"time"},"direction":"asc"},"offset":10,"limit":100}`},
		{name: "OnlyRequiredFields_Accepted", body: `{"kind":"deployment","start":1000,"end":2000,"limit":1}`},
		{name: "LimitOverMax_Accepted", body: `{"kind":"deployment","start":1000,"end":2000,"limit":9000}`},
		{name: "MissingKind_Rejected", body: `{"start":1000,"end":2000,"limit":100}`, wantErr: true},
		{name: "UnknownKind_Rejected", body: `{"kind":"scale","start":1000,"end":2000,"limit":100}`, wantErr: true},
		{name: "ZeroStart_Rejected", body: `{"kind":"deployment","start":0,"end":2000,"limit":100}`, wantErr: true},
		{name: "StartAfterEnd_Rejected", body: `{"kind":"deployment","start":3000,"end":2000,"limit":100}`, wantErr: true},
		{name: "ZeroLimit_Rejected", body: `{"kind":"deployment","start":1000,"end":2000,"limit":0}`, wantErr: true},
		{name: "NegativeOffset_Rejected", body: `{"kind":"deployment","start":1000,"end":2000,"limit":100,"offset":-1}`, wantErr: true},
		{name: "OrderByOtherKey_Rejected", body: `{"kind":"deployment","start":1000,"end":2000,"limit":100,"orderBy":{"key":{"name":"service"},"direction":"asc"}}`, wantErr: true},
		{name: "OrderByBadDirection_Rejected", body: `{"kind":"deployment","start":1000,"end":2000,"limit":100,"orderBy":{"key":{"name":"time"},"direction":"up"}}`, wantErr: true},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			var postable PostableChanges
			err := json.Unmarshal([]byte(testCase.body), &postable)

			if testCase.wantErr {
				require.Error(t, err)
				assert.True(t, errors.Ast(err, errors.TypeInvalidInput), "expected invalid input, got %v", err)
				return
			}

			require.NoError(t, err)
		})
	}
}

func TestNewQueryFromPostableChanges(t *testing.T) {
	testCases := []struct {
		name     string
		postable PostableChanges
		want     Query
	}{
		{
			name:     "NoFilterNoOrder_DefaultsToDesc",
			postable: PostableChanges{Kind: KindDeployment, Start: 1000, End: 2000, Limit: 50},
			want:     Query{Kind: KindDeployment, Start: 1000, End: 2000, OrderDirection: qbtypes.OrderDirectionDesc, Limit: 50},
		},
		{
			name: "FilterOrderOffset_Carried",
			postable: PostableChanges{
				Kind: KindDeployment, Start: 1000, End: 2000, Limit: 20, Offset: 40,
				Filter:  &qbtypes.Filter{Expression: "source = 'pushed'"},
				OrderBy: &qbtypes.OrderBy{Direction: qbtypes.OrderDirectionAsc},
			},
			want: Query{Kind: KindDeployment, Start: 1000, End: 2000, FilterExpression: "source = 'pushed'", OrderDirection: qbtypes.OrderDirectionAsc, Offset: 40, Limit: 20},
		},
		{
			name:     "LimitOverMax_Clamped",
			postable: PostableChanges{Kind: KindDeployment, Start: 1000, End: 2000, Limit: 9000},
			want:     Query{Kind: KindDeployment, Start: 1000, End: 2000, OrderDirection: qbtypes.OrderDirectionDesc, Limit: MaxLimit},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			assert.Equal(t, testCase.want, *NewQueryFromPostableChanges(&testCase.postable))
		})
	}
}

func TestNewHistoryAvailableFrom(t *testing.T) {
	testCases := []struct {
		name                 string
		historyAvailableFrom map[telemetrytypes.Signal]int64
		want                 *int64
	}{
		{name: "NoSignals_Nil", historyAvailableFrom: map[telemetrytypes.Signal]int64{}},
		{name: "OneSignal_ItsValue", historyAvailableFrom: map[telemetrytypes.Signal]int64{telemetrytypes.SignalLogs: 700}, want: int64Pointer(700)},
		{
			name:                 "ThreeSignals_Earliest",
			historyAvailableFrom: map[telemetrytypes.Signal]int64{telemetrytypes.SignalTraces: 500, telemetrytypes.SignalLogs: 300, telemetrytypes.SignalMetrics: 900},
			want:                 int64Pointer(300),
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			assert.Equal(t, testCase.want, NewHistoryAvailableFrom(testCase.historyAvailableFrom))
		})
	}
}

func TestNewChanges(t *testing.T) {
	testCases := []struct {
		name        string
		records     []Change
		wantRecords int
	}{
		{name: "NilRecords_EmptySlice", records: nil, wantRecords: 0},
		{name: "TwoRecords_Kept", records: []Change{{Kind: KindDeployment}, {Kind: KindDeployment}}, wantRecords: 2},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			changes := NewChanges(testCase.records, 7, nil, nil)

			require.NotNil(t, changes.Records)
			assert.Len(t, changes.Records, testCase.wantRecords)
			assert.Equal(t, uint64(7), changes.Total)
			assert.Nil(t, changes.HistoryAvailableFrom)
		})
	}
}

func TestChangeUnmarshalJSON(t *testing.T) {
	testCases := []struct {
		name        string
		body        string
		wantService string
		wantErr     bool
	}{
		{name: "DeploymentKind_SpecDecoded", body: `{"kind":"deployment","spec":{"service":"checkout","event":null}}`, wantService: "checkout"},
		{name: "UnknownKind_Rejected", body: `{"kind":"scale","spec":{}}`, wantErr: true},
		{name: "MissingKind_Rejected", body: `{"spec":{}}`, wantErr: true},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			var change Change
			err := json.Unmarshal([]byte(testCase.body), &change)

			if testCase.wantErr {
				require.Error(t, err)
				return
			}

			require.NoError(t, err)
			spec, ok := change.Spec.(DeploymentSpec)
			require.True(t, ok, "expected DeploymentSpec, got %T", change.Spec)
			assert.Equal(t, testCase.wantService, spec.Service)
		})
	}
}

func int64Pointer(value int64) *int64 {
	return &value
}
