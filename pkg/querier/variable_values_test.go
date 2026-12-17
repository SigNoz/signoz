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
		{
			name:     "DollarVariable_TimeSuffixes",
			body:     `{"query": "SELECT a FROM t WHERE ms >= intDiv($start_timestamp_ms, 86400000) AND ns >= $start_timestamp_nano AND s >= $start_timestamp - 1800", "variables": {"start_timestamp": 1700000000, "start_timestamp_ms": 1700000000000, "start_timestamp_nano": 1700000000000000000}}`,
			expected: "SELECT a FROM t WHERE ms >= intDiv(1700000000000.000000, 86400000) AND ns >= 1700000000000000000.000000 AND s >= 1700000000.000000 - 1800",
		},
		{
			name:     "DollarVariable_DottedNamesSharingPrefix",
			body:     `{"query": "SELECT $service.name, $service.namespace, $service.name.2", "variables": {"service.name": "a", "service.namespace": "b", "service.name.2": "c"}}`,
			expected: "SELECT 'a', 'b', 'c'",
		},
		{
			name:     "DollarVariable_DollarDollarColumn",
			body:     `{"query": "SELECT a FROM t WHERE resource_string_service$$name = $service", "variables": {"service": "api"}}`,
			expected: "SELECT a FROM t WHERE resource_string_service$$name = 'api'",
		},
		{
			name:     "DollarVariable_DollarInRegex",
			body:     `{"query": "SELECT a FROM t WHERE match(b, '^([a-z]+)(-[0-9a-f]{8}|$)') AND match(c, '_(dev|prod)$') AND d = $env", "variables": {"env": "prod"}}`,
			expected: "SELECT a FROM t WHERE match(b, '^([a-z]+)(-[0-9a-f]{8}|$)') AND match(c, '_(dev|prod)$') AND d = 'prod'",
		},
		{
			name:     "DollarVariable_InComment",
			body:     `{"query": "-- Options for the \"$team\" dropdown\nSELECT a FROM t WHERE b = $team", "variables": {"team": "core"}}`,
			expected: "-- Options for the \"'core'\" dropdown\nSELECT a FROM t WHERE b = 'core'",
		},
		{
			name:     "DollarVariable_AllGuard",
			body:     `{"query": "SELECT a FROM t WHERE '__all__' IN ($team) OR team IN ($team)", "variables": {"team": ["core", "infra"]}}`,
			expected: "SELECT a FROM t WHERE '__all__' IN (['core','infra']) OR team IN (['core','infra'])",
		},
		{
			name:     "DollarVariable_Unset",
			body:     `{"query": "SELECT a FROM t WHERE b IN $service", "variables": {"env": "prod"}}`,
			expected: "SELECT a FROM t WHERE b IN $service",
		},
		{
			name:     "TemplateVariable_SpacedAndMixed",
			body:     `{"query": "SELECT a FROM t WHERE b = {{ .env }} AND c >= $start_timestamp_ms", "variables": {"env": "prod", "start_timestamp_ms": 1700000000000}}`,
			expected: "SELECT a FROM t WHERE b = 'prod' AND c >= 1700000000000.000000",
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
