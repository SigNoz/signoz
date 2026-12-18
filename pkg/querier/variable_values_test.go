package querier

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/errors"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
)

func TestRenderVariableValuesQuery_Pass(t *testing.T) {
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

func TestRenderVariableValuesQuery_Fail(t *testing.T) {
	testCases := []struct {
		name          string
		body          string
		expectedError string
	}{
		{
			name:          "DuplicateElse",
			body:          `{"query": "SELECT a FROM t WHERE id = {{if .X}}1{{else}}2{{else}}3{{end}}"}`,
			expectedError: "expected end; found {{else}}",
		},
		{
			name:          "UnclosedAction",
			body:          `{"query": "SELECT a FROM t WHERE b = {{.env", "variables": {"env": "prod"}}`,
			expectedError: "unclosed action",
		},
		{
			name:          "BracesVariable_Unset",
			body:          `{"query": "SELECT a FROM t WHERE b = {{env}}"}`,
			expectedError: `function "env" not defined`,
		},
		{
			name:          "FieldOfString",
			body:          `{"query": "SELECT a FROM t WHERE b = {{.env.name}}", "variables": {"env": "prod"}}`,
			expectedError: "can't evaluate field name in type string",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			req := new(qbtypes.VariableValuesRequest)
			require.NoError(t, json.Unmarshal([]byte(testCase.body), req))

			_, err := renderVariableValuesQuery(req)
			assert.ErrorContains(t, err, testCase.expectedError)
			assert.True(t, errors.Asc(err, qbtypes.ErrCodeVariableQueryInvalidTemplate))
		})
	}
}
