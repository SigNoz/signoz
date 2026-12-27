package implchanges

import (
	"context"
	"testing"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/changetypes"
	"github.com/SigNoz/signoz/pkg/types/changetypes/changetypestest"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/require"
)

func TestModuleListChanges(t *testing.T) {
	testCases := []struct {
		name                 string
		storableDeployments  []*changetypes.StorableDeployment
		total                uint64
		listErr              error
		historyAvailableFrom map[telemetrytypes.Signal]int64
		historyErr           error
		wantRecords          int
		wantHistory          *int64
		wantErr              bool
	}{
		{
			name: "TwoRows_RecordsTotalAndHistory",
			storableDeployments: []*changetypes.StorableDeployment{
				{Source: "detected", Signal: "traces", Labels: map[string]string{changetypes.LabelServiceName: "checkout"}},
				{Source: "pushed", Signal: "logs", Labels: map[string]string{changetypes.LabelServiceName: "cart"}},
			},
			total:                42,
			historyAvailableFrom: map[telemetrytypes.Signal]int64{telemetrytypes.SignalTraces: 900, telemetrytypes.SignalMetrics: 400},
			wantRecords:          2,
			wantHistory:          int64Pointer(400),
		},
		{name: "NoRows_EmptyRecordsNilHistory", wantRecords: 0},
		{name: "ListFails_ErrorPassedUp", listErr: errors.NewInternalf(errors.CodeInternal, "list failed"), wantErr: true},
		{name: "HistoryFails_ErrorPassedUp", historyErr: errors.NewInternalf(errors.CodeInternal, "history failed"), wantErr: true},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			store := changetypestest.NewMockStore(t)
			orgID := valuer.GenerateUUID()

			store.EXPECT().ListDeployments(mock.Anything, orgID, mock.Anything).Return(testCase.storableDeployments, testCase.total, testCase.listErr)
			if testCase.listErr == nil {
				store.EXPECT().ListHistoryAvailableFrom(mock.Anything, orgID, changetypes.KindDeployment).Return(testCase.historyAvailableFrom, testCase.historyErr)
			}

			changes, err := NewModule(store).ListChanges(context.Background(), orgID, &changetypes.PostableChanges{Kind: changetypes.KindDeployment, Start: 100, End: 200, Limit: 10})

			if testCase.wantErr {
				require.Error(t, err)
				return
			}

			require.NoError(t, err)
			require.NotNil(t, changes)
			assert.Len(t, changes.Records, testCase.wantRecords)
			assert.Equal(t, testCase.total, changes.Total)
			assert.Equal(t, testCase.wantHistory, changes.HistoryAvailableFrom)
		})
	}
}

func TestModuleListFieldKeys(t *testing.T) {
	testCases := []struct {
		name         string
		storedKeys   []string
		storeErr     error
		limit        int
		wantKeys     int
		wantComplete bool
		wantErr      bool
	}{
		{name: "StoredKeys_ColumnKeysAdded", storedKeys: []string{"service.name"}, wantKeys: 4, wantComplete: true},
		{name: "OverLimit_Incomplete", storedKeys: []string{"cloud.region", "cloud.provider"}, limit: 3, wantKeys: 3, wantComplete: false},
		{name: "StoreFails_ErrorPassedUp", storeErr: errors.NewInternalf(errors.CodeInternal, "keys failed"), wantErr: true},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			store := changetypestest.NewMockStore(t)
			orgID := valuer.GenerateUUID()
			store.EXPECT().ListFieldKeys(mock.Anything, orgID, mock.Anything).Return(testCase.storedKeys, testCase.storeErr)

			fieldKeys, err := NewModule(store).ListFieldKeys(context.Background(), orgID, &changetypes.PostableFieldKeysParams{Kind: changetypes.KindDeployment, Limit: testCase.limit})

			if testCase.wantErr {
				require.Error(t, err)
				return
			}

			require.NoError(t, err)
			require.NotNil(t, fieldKeys)
			assert.Len(t, fieldKeys.Keys, testCase.wantKeys)
			assert.Equal(t, testCase.wantComplete, fieldKeys.Complete)
		})
	}
}

func TestModuleListFieldValues(t *testing.T) {
	testCases := []struct {
		name         string
		storedValues []string
		storeErr     error
		wantValues   []string
		wantErr      bool
	}{
		{name: "StoredValues_Returned", storedValues: []string{"prod", "staging"}, wantValues: []string{"prod", "staging"}},
		{name: "StoreFails_ErrorPassedUp", storeErr: errors.NewInternalf(errors.CodeInternal, "values failed"), wantErr: true},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			store := changetypestest.NewMockStore(t)
			orgID := valuer.GenerateUUID()
			store.EXPECT().ListFieldValues(mock.Anything, orgID, mock.Anything).Return(testCase.storedValues, testCase.storeErr)

			params := &changetypes.PostableFieldValuesParams{PostableFieldKeysParams: changetypes.PostableFieldKeysParams{Kind: changetypes.KindDeployment}, Name: "deployment.environment.name"}
			fieldValues, err := NewModule(store).ListFieldValues(context.Background(), orgID, params)

			if testCase.wantErr {
				require.Error(t, err)
				return
			}

			require.NoError(t, err)
			require.NotNil(t, fieldValues.Values)
			assert.Equal(t, testCase.wantValues, fieldValues.Values.StringValues)
		})
	}
}

func int64Pointer(value int64) *int64 {
	return &value
}
