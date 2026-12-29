package querybuildertypesv5

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/SigNoz/signoz/pkg/jsonschema"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestQueryRangeRequest_JSONV2(t *testing.T) {
	testCases := []struct {
		name    string
		body    string
		wantErr string
	}{
		{
			name: "ExactKeys_Bound",
			body: `{"start":1,"end":2,"requestType":"time_series","compositeQuery":{"queries":[{"type":"builder_query","spec":{"name":"A","signal":"logs"}}]}}`,
		},
		{
			name:    "DuplicateSignal_Rejected",
			body:    `{"start":1,"end":2,"requestType":"time_series","compositeQuery":{"queries":[{"type":"builder_query","spec":{"name":"A","signal":"logs","signal":"traces"}}]}}`,
			wantErr: jsonschema.ErrMessageInvalidJSON,
		},
		{
			name:    "CaseVariantSignal_Rejected",
			body:    `{"start":1,"end":2,"requestType":"time_series","compositeQuery":{"queries":[{"type":"builder_query","spec":{"name":"A","signal":"logs","SIGNAL":"traces"}}]}}`,
			wantErr: `unknown field "SIGNAL" in query spec for *querybuildertypesv5.QueryBuilderQuery[github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5.LogAggregation]`,
		},
		{
			name:    "CaseVariantSpec_Rejected",
			body:    `{"start":1,"end":2,"requestType":"time_series","compositeQuery":{"queries":[{"type":"builder_query","spec":{"name":"A","signal":"logs"},"SPEC":{"name":"A","signal":"traces"}}]}}`,
			wantErr: `unknown field "SPEC"`,
		},
		{
			name:    "CaseVariantQueries_Rejected",
			body:    `{"start":1,"end":2,"requestType":"time_series","compositeQuery":{"queries":[],"QUERIES":[{"type":"builder_query","spec":{"name":"A","signal":"traces"}}]}}`,
			wantErr: `unknown field "QUERIES" in composite query`,
		},
		{
			name:    "CaseVariantCompositeQuery_Rejected",
			body:    `{"start":1,"end":2,"requestType":"time_series","compositeQuery":{"queries":[]},"COMPOSITEQUERY":{"queries":[{"type":"builder_query","spec":{"name":"A","signal":"traces"}}]}}`,
			wantErr: `unknown field "COMPOSITEQUERY"`,
		},
		{
			name:    "DuplicateCompositeQuery_Rejected",
			body:    `{"start":1,"end":2,"requestType":"time_series","compositeQuery":{"queries":[]},"compositeQuery":{"queries":[{"type":"builder_query","spec":{"name":"A","signal":"traces"}}]}}`,
			wantErr: jsonschema.ErrMessageInvalidJSON,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			request := new(QueryRangeRequest)
			err := jsonschema.UnmarshalV2(strings.NewReader(testCase.body), request)
			if testCase.wantErr != "" {
				require.Error(t, err)
				assert.Equal(t, testCase.wantErr, err.Error())
				return
			}

			require.NoError(t, err)
			require.Len(t, request.CompositeQuery.Queries, 1)
			assert.Equal(t, telemetrytypes.SignalLogs, request.CompositeQuery.Queries[0].Spec.(QueryBuilderQuery[LogAggregation]).Signal)
		})
	}
}

func TestQueryRangeRequest_V1KeepsLastDuplicateWins(t *testing.T) {
	request := new(QueryRangeRequest)
	body := `{"start":1,"end":2,"requestType":"time_series","compositeQuery":{"queries":[{"type":"builder_query","spec":{"name":"A","signal":"logs","signal":"traces"}}]}}`
	require.NoError(t, json.Unmarshal([]byte(body), request))

	require.Len(t, request.CompositeQuery.Queries, 1)
	assert.Equal(t, telemetrytypes.SignalTraces, request.CompositeQuery.Queries[0].Spec.(QueryBuilderQuery[TraceAggregation]).Signal)
}
