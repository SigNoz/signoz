package querier

import (
	"context"
	"encoding/json"
	"testing"

	cmock "github.com/SigNoz/clickhouse-go-mock"
	"github.com/SigNoz/signoz/pkg/clickhousesql"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/flagger"
	"github.com/SigNoz/signoz/pkg/flagger/flaggertest"
	"github.com/SigNoz/signoz/pkg/instrumentation/instrumentationtest"
	"github.com/SigNoz/signoz/pkg/telemetrystore"
	"github.com/SigNoz/signoz/pkg/telemetrystore/telemetrystoretest"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestRenderVariableValuesQuery(t *testing.T) {
	testCases := []struct {
		name     string
		body     string
		expected string
	}{
		{
			name:     "NoVariables",
			body:     `{"query": "select * from table"}`,
			expected: "select * from table",
		},
		{
			name:     "TemplateVariable_String",
			body:     `{"query": "select * from table where id = {{.id}}", "variables": {"id": "1"}}`,
			expected: "select * from table where id = '1'",
		},
		{
			name:     "TemplateVariable_EmptyString",
			body:     `{"query": "select name from table where id = {{.id}}", "variables": {"id": ""}}`,
			expected: "select name from table where id = ''",
		},
		{
			name:     "TemplateVariable_StringWithQuote",
			body:     `{"query": "select * from table where name = {{.name}}", "variables": {"name": "o'brien"}}`,
			expected: `select * from table where name = 'o\'brien'`,
		},
		{
			name:     "TemplateVariable_StringList",
			body:     `{"query": "SELECT operation FROM table WHERE serviceName IN {{.serviceName}}", "variables": {"serviceName": ["frontend", "route"]}}`,
			expected: "SELECT operation FROM table WHERE serviceName IN ['frontend','route']",
		},
		{
			name:     "TemplateVariable_MixedTypes",
			body:     `{"query": "SELECT body FROM table Where id = {{.id}} AND elapsed_time >= {{.elapsed_time}} AND serviceName IN {{.serviceName}}", "variables": {"serviceName": ["cart", "checkout"], "id": "abc", "elapsed_time": 1.24}}`,
			expected: "SELECT body FROM table Where id = 'abc' AND elapsed_time >= 1.240000 AND serviceName IN ['cart','checkout']",
		},
		{
			name:     "BracesVariable",
			body:     `{"query": "SELECT name FROM table WHERE env = {{env}}", "variables": {"env": "prod"}}`,
			expected: "SELECT name FROM table WHERE env = 'prod'",
		},
		{
			name:     "BracketsVariable",
			body:     `{"query": "SELECT name FROM table WHERE env = [[env]]", "variables": {"env": "prod"}}`,
			expected: "SELECT name FROM table WHERE env = 'prod'",
		},
		{
			name:     "DollarVariable",
			body:     `{"query": "SELECT name FROM table WHERE env = $env", "variables": {"env": "prod"}}`,
			expected: "SELECT name FROM table WHERE env = 'prod'",
		},
		{
			name:     "TemplateVariable",
			body:     `{"query": "SELECT name FROM table WHERE env = {{.env}}", "variables": {"env": "prod"}}`,
			expected: "SELECT name FROM table WHERE env = 'prod'",
		},
		{
			name:     "DollarVariable_LongestNameFirst",
			body:     `{"query": "SELECT $service, $service_name", "variables": {"service": "a", "service_name": "b"}}`,
			expected: "SELECT 'a', 'b'",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			req := new(qbtypes.VariableValuesRequest)
			require.NoError(t, json.Unmarshal([]byte(testCase.body), req))

			query, err := renderVariableValuesQuery(req)
			require.NoError(t, err)
			assert.Equal(t, testCase.expected, query)
		})
	}
}

func TestRenderVariableValuesQuery_InvalidTemplate(t *testing.T) {
	_, err := renderVariableValuesQuery(&qbtypes.VariableValuesRequest{
		Query: "SELECT durationNano from signoz_traces.signoz_index_v2 WHERE id = {{if .X}}1{{else}}2{{else}}3{{end}}",
	})
	assert.ErrorContains(t, err, "expected end; found {{else}}")
}

func TestQueryVariableValues_RejectInvalidClickHouseSQL(t *testing.T) {
	testCases := []struct {
		name           string
		query          string
		rejectInvalid  bool
		expectedValues []any
		expectedCode   errors.Code
	}{
		{
			name:           "FlagEnabled_ValidStatement",
			query:          "SELECT DISTINCT name FROM signoz_traces.distributed_signoz_index_v3",
			rejectInvalid:  true,
			expectedValues: []any{"frontend", "route"},
		},
		{
			name:          "FlagEnabled_TableFunction",
			query:         "SELECT line FROM url('http://localhost', 'LineAsString')",
			rejectInvalid: true,
			expectedCode:  clickhousesql.CodeTableFunction,
		},
		{
			name:           "FlagDisabled_InternalDatabase",
			query:          "SELECT name FROM system.tables",
			expectedValues: []any{"frontend", "route"},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			telemetryStore := telemetrystoretest.New(telemetrystore.Config{}, &queryMatcherAny{})
			if testCase.expectedValues != nil {
				telemetryStore.Mock().
					ExpectQuery("SELECT any").
					WillReturnRows(cmock.NewRows([]cmock.ColumnType{{Name: "name", Type: "String"}}, [][]any{{"frontend"}, {"route"}}))
			}

			q := &querier{
				logger:         instrumentationtest.New().Logger(),
				fl:             flaggertest.WithBooleanFlags(t, map[string]bool{flagger.FeatureRejectInvalidClickHouseSQL.String(): testCase.rejectInvalid}),
				telemetryStore: telemetryStore,
			}

			response, err := q.QueryVariableValues(context.Background(), valuer.GenerateUUID(), &qbtypes.VariableValuesRequest{Query: testCase.query})
			if testCase.expectedValues == nil {
				require.Error(t, err)
				assert.True(t, errors.Asc(err, testCase.expectedCode))
				return
			}

			require.NoError(t, err)
			assert.Equal(t, testCase.expectedValues, response.VariableValues)
		})
	}
}
