package exprcompiler_test

import (
	"context"
	"testing"

	"github.com/SigNoz/signoz/pkg/parser/filterquery/exprcompiler"
	"github.com/SigNoz/signoz/pkg/telemetryschema/logstelemetryschema"
	"github.com/SigNoz/signoz/pkg/telemetryschema/tracestelemetryschema"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes/telemetrytypestest"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestCompileFilter(t *testing.T) {
	metadataStore := telemetrytypestest.NewMockMetadataStore()
	for _, fields := range []map[string]telemetrytypes.TelemetryFieldKey{tracestelemetryschema.IntrinsicFields, tracestelemetryschema.CalculatedFields, logstelemetryschema.IntrinsicFields} {
		for _, field := range fields {
			metadataStore.SetKey(&field)
		}
	}
	metadataStore.SetKeys([]*telemetrytypes.TelemetryFieldKey{
		{Name: "service.name", Signal: telemetrytypes.SignalTraces, FieldContext: telemetrytypes.FieldContextResource, FieldDataType: telemetrytypes.FieldDataTypeString},
		{Name: "http.route", Signal: telemetrytypes.SignalTraces, FieldContext: telemetrytypes.FieldContextAttribute, FieldDataType: telemetrytypes.FieldDataTypeString},
		{Name: "http.status_code", Signal: telemetrytypes.SignalTraces, FieldContext: telemetrytypes.FieldContextAttribute, FieldDataType: telemetrytypes.FieldDataTypeFloat64},
		{Name: "cache.hit", Signal: telemetrytypes.SignalTraces, FieldContext: telemetrytypes.FieldContextAttribute, FieldDataType: telemetrytypes.FieldDataTypeBool},
		{Name: "http_method", Signal: telemetrytypes.SignalTraces, FieldContext: telemetrytypes.FieldContextAttribute, FieldDataType: telemetrytypes.FieldDataTypeString},
		{Name: "service.name", Signal: telemetrytypes.SignalLogs, FieldContext: telemetrytypes.FieldContextResource, FieldDataType: telemetrytypes.FieldDataTypeString},
		{Name: "reason", Signal: telemetrytypes.SignalLogs, FieldContext: telemetrytypes.FieldContextAttribute, FieldDataType: telemetrytypes.FieldDataTypeString},
	})
	compiler := exprcompiler.New(metadataStore)

	testCases := []struct {
		name                 string
		signal               telemetrytypes.Signal
		filter               string
		expectedProgram      string
		expectedErrorMessage string
	}{
		{
			name:            "ResourceAttributeEquals",
			signal:          telemetrytypes.SignalTraces,
			filter:          `service.name = 'checkout'`,
			expectedProgram: `resource['service.name'] == 'checkout'`,
		},
		{
			name:            "QualifiedResourceAttribute",
			signal:          telemetrytypes.SignalTraces,
			filter:          `resource.service.name = 'checkout'`,
			expectedProgram: `resource['service.name'] == 'checkout'`,
		},
		{
			name:            "In",
			signal:          telemetrytypes.SignalTraces,
			filter:          `http.route IN ('/pay', '/cart')`,
			expectedProgram: `attributes['http.route'] in ['/pay', '/cart']`,
		},
		{
			name:            "NotIn",
			signal:          telemetrytypes.SignalTraces,
			filter:          `http.route NOT IN ('/pay', '/cart')`,
			expectedProgram: `not (attributes['http.route'] in ['/pay', '/cart'])`,
		},
		{
			name:            "NumberAttribute_GuardedCast",
			signal:          telemetrytypes.SignalTraces,
			filter:          `http.status_code = 200`,
			expectedProgram: `attributes['http.status_code'] != nil and float(attributes['http.status_code']) == 200`,
		},
		{
			name:            "NumberAttribute_QuotedOperand_ComparedAsNumber",
			signal:          telemetrytypes.SignalTraces,
			filter:          `http.status_code = '200'`,
			expectedProgram: `attributes['http.status_code'] != nil and float(attributes['http.status_code']) == 200`,
		},
		{
			name:            "NumberAttribute_NotEquals_MatchesMissing",
			signal:          telemetrytypes.SignalTraces,
			filter:          `http.status_code != 200`,
			expectedProgram: `not (attributes['http.status_code'] != nil and float(attributes['http.status_code']) == 200)`,
		},
		{
			name:            "NumberAttribute_GreaterOrEqual",
			signal:          telemetrytypes.SignalTraces,
			filter:          `http.status_code >= 500`,
			expectedProgram: `attributes['http.status_code'] != nil and float(attributes['http.status_code']) >= 500`,
		},
		{
			name:            "NumberAttribute_In",
			signal:          telemetrytypes.SignalTraces,
			filter:          `http.status_code IN (500, 503)`,
			expectedProgram: `attributes['http.status_code'] != nil and float(attributes['http.status_code']) in [500, 503]`,
		},
		{
			name:            "BoolAttribute_QuotedOperand_ComparedAsBool",
			signal:          telemetrytypes.SignalTraces,
			filter:          `cache.hit = 'true'`,
			expectedProgram: `attributes['cache.hit'] == true`,
		},
		{
			name:            "KindString",
			signal:          telemetrytypes.SignalTraces,
			filter:          `kind_string = 'Server'`,
			expectedProgram: `kind_string == 'Server'`,
		},
		{
			name:            "CalculatedColumn_Bool",
			signal:          telemetrytypes.SignalTraces,
			filter:          `has_error = true`,
			expectedProgram: `has_error == true`,
		},
		{
			name:            "CalculatedColumn_NumberOperand_KeepsSpelling",
			signal:          telemetrytypes.SignalTraces,
			filter:          `response_status_code = 500`,
			expectedProgram: `response_status_code == '500'`,
		},
		{
			name:            "DurationLessThan",
			signal:          telemetrytypes.SignalTraces,
			filter:          `duration_nano < 300000000`,
			expectedProgram: `duration_nano < 300000000`,
		},
		{
			name:            "Between",
			signal:          telemetrytypes.SignalTraces,
			filter:          `duration_nano BETWEEN 1000 AND 5000`,
			expectedProgram: `duration_nano >= 1000 and duration_nano <= 5000`,
		},
		{
			name:            "Exists",
			signal:          telemetrytypes.SignalTraces,
			filter:          `http.route EXISTS`,
			expectedProgram: `attributes['http.route'] != nil`,
		},
		{
			name:            "NotExists",
			signal:          telemetrytypes.SignalTraces,
			filter:          `http.route NOT EXISTS`,
			expectedProgram: `not (attributes['http.route'] != nil)`,
		},
		{
			name:            "NotOverExists",
			signal:          telemetrytypes.SignalTraces,
			filter:          `service.name = 'checkout' AND NOT http.route EXISTS`,
			expectedProgram: `resource['service.name'] == 'checkout' and not (attributes['http.route'] != nil)`,
		},
		{
			name:            "Contains_IgnoresCase",
			signal:          telemetrytypes.SignalTraces,
			filter:          `name CONTAINS 'Pay'`,
			expectedProgram: `lower(name) contains 'pay'`,
		},
		{
			name:            "Like_Anchored",
			signal:          telemetrytypes.SignalTraces,
			filter:          `http.route LIKE '/pa%'`,
			expectedProgram: `attributes['http.route'] != nil and attributes['http.route'] matches '^/pa(?s:.*)$'`,
		},
		{
			name:            "Like_EscapedPercent_Literal",
			signal:          telemetrytypes.SignalTraces,
			filter:          `http.route LIKE '100\%'`,
			expectedProgram: `attributes['http.route'] != nil and attributes['http.route'] matches '^100%$'`,
		},
		{
			name:            "ILike_CaseInsensitive",
			signal:          telemetrytypes.SignalTraces,
			filter:          `http.route ILIKE '/PA_'`,
			expectedProgram: `attributes['http.route'] != nil and attributes['http.route'] matches '(?i)^/PA(?s:.)$'`,
		},
		{
			name:            "NotLike",
			signal:          telemetrytypes.SignalTraces,
			filter:          `http.route NOT LIKE '/pa%'`,
			expectedProgram: `not (attributes['http.route'] != nil and attributes['http.route'] matches '^/pa(?s:.*)$')`,
		},
		{
			name:            "Regexp_BackslashKept",
			signal:          telemetrytypes.SignalTraces,
			filter:          `http.route REGEXP '^/pay/\d+$'`,
			expectedProgram: `attributes['http.route'] != nil and attributes['http.route'] matches '^/pay/\\d+$'`,
		},
		{
			name:            "ColumnAndAttribute_BothRead",
			signal:          telemetrytypes.SignalTraces,
			filter:          `http_method = 'GET'`,
			expectedProgram: `(http_method == 'GET' or attributes['http_method'] == 'GET')`,
		},
		{
			name:            "ColumnAndAttribute_NotEquals_BothDiffer",
			signal:          telemetrytypes.SignalTraces,
			filter:          `http_method != 'GET'`,
			expectedProgram: `not (http_method == 'GET' or attributes['http_method'] == 'GET')`,
		},
		{
			name:            "QualifiedAttribute_UnknownToMetadata",
			signal:          telemetrytypes.SignalTraces,
			filter:          `attribute.feature.flag = 'on'`,
			expectedProgram: `attributes['feature.flag'] == 'on'`,
		},
		{
			name:            "QualifiedAttribute_UnknownToMetadata_Exists",
			signal:          telemetrytypes.SignalTraces,
			filter:          `attribute.feature.flag EXISTS`,
			expectedProgram: `attributes['feature.flag'] != nil`,
		},
		{
			name:            "Grouping",
			signal:          telemetrytypes.SignalTraces,
			filter:          `(service.name = 'checkout' OR service.name = 'cart') AND kind_string = 'Server'`,
			expectedProgram: `(resource['service.name'] == 'checkout' or resource['service.name'] == 'cart') and kind_string == 'Server'`,
		},
		{
			name:            "ImplicitAnd",
			signal:          telemetrytypes.SignalTraces,
			filter:          `kind_string = 'Server' has_error = true`,
			expectedProgram: `kind_string == 'Server' and has_error == true`,
		},
		{
			name:            "NotOverComparison",
			signal:          telemetrytypes.SignalTraces,
			filter:          `NOT kind_string = 'Server'`,
			expectedProgram: `not (kind_string == 'Server')`,
		},
		{
			name:            "QuoteInValue_Escaped",
			signal:          telemetrytypes.SignalTraces,
			filter:          `http.route = 'it\'s'`,
			expectedProgram: `attributes['http.route'] == 'it\'s'`,
		},
		{
			name:            "EmptyFilter_MatchesAll",
			signal:          telemetrytypes.SignalTraces,
			filter:          ``,
			expectedProgram: ``,
		},
		{
			name:            "Logs_DesignExample",
			signal:          telemetrytypes.SignalLogs,
			filter:          `service.name = 'payments' AND severity_text = 'ERROR' AND body CONTAINS 'payment failed'`,
			expectedProgram: `resource['service.name'] == 'payments' and severity_text == 'ERROR' and lower(body) contains 'payment failed'`,
		},
		{
			name:            "Logs_SeverityNumber",
			signal:          telemetrytypes.SignalLogs,
			filter:          `severity_number >= 17`,
			expectedProgram: `severity_number >= 17`,
		},
		{
			name:            "Logs_ScopeName",
			signal:          telemetrytypes.SignalLogs,
			filter:          `scope_name = 'payments.client'`,
			expectedProgram: `scope_name == 'payments.client'`,
		},
		{
			name:            "Logs_AttributeIn",
			signal:          telemetrytypes.SignalLogs,
			filter:          `reason IN ('card_declined', 'timeout')`,
			expectedProgram: `attributes['reason'] in ['card_declined', 'timeout']`,
		},
		{
			name:                 "UnknownKey_Error",
			signal:               telemetrytypes.SignalTraces,
			filter:               `http.methd = 'GET'`,
			expectedErrorMessage: "filter: 1:0: key `http.methd` not found",
		},
		{
			name:                 "FreeText_Error",
			signal:               telemetrytypes.SignalTraces,
			filter:               `checkout`,
			expectedErrorMessage: "filter: 1:0: free text `checkout` is not supported in a derived metric filter; compare a field instead",
		},
		{
			name:                 "FunctionCall_Error",
			signal:               telemetrytypes.SignalTraces,
			filter:               `has(http.route, '/pay')`,
			expectedErrorMessage: "filter: 1:0: `has(http.route,'/pay')` is not supported in a derived metric filter",
		},
		{
			name:                 "InvalidRegexp_Error",
			signal:               telemetrytypes.SignalTraces,
			filter:               `http.route REGEXP '['`,
			expectedErrorMessage: "filter: 1:0: `[` is not a valid regular expression: error parsing regexp: missing closing ]: `[`",
		},
		{
			name:                 "TextColumnOrdering_Error",
			signal:               telemetrytypes.SignalTraces,
			filter:               `kind_string > 5`,
			expectedErrorMessage: "filter: 1:0: `kind_string` is not a number and cannot be compared with >",
		},
		{
			name:                 "BoolColumnWithText_Error",
			signal:               telemetrytypes.SignalTraces,
			filter:               `has_error = 'yes'`,
			expectedErrorMessage: "filter: 1:0: `has_error` is true or false; compare it with true or false",
		},
		{
			name:                 "SpanScope_Error",
			signal:               telemetrytypes.SignalTraces,
			filter:               `scope.name = 'io.opentelemetry.http'`,
			expectedErrorMessage: "filter: 1:0: `scope.name` is not available to a derived metric",
		},
		{
			name:                 "Logs_TraceFlags_Error",
			signal:               telemetrytypes.SignalLogs,
			filter:               `trace_flags = 1`,
			expectedErrorMessage: "filter: 1:0: `trace_flags` is not available to a derived metric",
		},
		{
			name:                 "Logs_BodyPath_Error",
			signal:               telemetrytypes.SignalLogs,
			filter:               `body.user.id = 'u1'`,
			expectedErrorMessage: "filter: 1:0: `body.user.id` is not available to a derived metric",
		},
		{
			name:                 "Logs_SpanField_Error",
			signal:               telemetrytypes.SignalLogs,
			filter:               `duration_nano > 5`,
			expectedErrorMessage: "filter: 1:0: key `duration_nano` not found",
		},
		{
			name:                 "TwoProblems_Error",
			signal:               telemetrytypes.SignalTraces,
			filter:               `http.methd = 'GET' AND checkout`,
			expectedErrorMessage: "filter has 2 problems",
		},
		{
			name:                 "MetricsSignal_Error",
			signal:               telemetrytypes.SignalMetrics,
			filter:               `service.name = 'checkout'`,
			expectedErrorMessage: `signal must be "traces" or "logs", got "metrics"`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			program, err := compiler.CompileFilter(context.Background(), valuer.GenerateUUID(), testCase.signal, testCase.filter)

			if testCase.expectedErrorMessage != "" {
				assert.EqualError(t, err, testCase.expectedErrorMessage)
				return
			}
			require.NoError(t, err)
			assert.Equal(t, testCase.expectedProgram, program)
		})
	}
}

func TestCompileValue(t *testing.T) {
	metadataStore := telemetrytypestest.NewMockMetadataStore()
	for _, fields := range []map[string]telemetrytypes.TelemetryFieldKey{tracestelemetryschema.IntrinsicFields, tracestelemetryschema.CalculatedFields, logstelemetryschema.IntrinsicFields} {
		for _, field := range fields {
			metadataStore.SetKey(&field)
		}
	}
	metadataStore.SetKeys([]*telemetrytypes.TelemetryFieldKey{
		{Name: "order.amount", Signal: telemetrytypes.SignalTraces, FieldContext: telemetrytypes.FieldContextAttribute, FieldDataType: telemetrytypes.FieldDataTypeFloat64},
		{Name: "cache.hit", Signal: telemetrytypes.SignalTraces, FieldContext: telemetrytypes.FieldContextAttribute, FieldDataType: telemetrytypes.FieldDataTypeBool},
		{Name: "http_method", Signal: telemetrytypes.SignalTraces, FieldContext: telemetrytypes.FieldContextAttribute, FieldDataType: telemetrytypes.FieldDataTypeString},
		{Name: "log.duration", Signal: telemetrytypes.SignalLogs, FieldContext: telemetrytypes.FieldContextAttribute, FieldDataType: telemetrytypes.FieldDataTypeFloat64},
	})
	compiler := exprcompiler.New(metadataStore)

	testCases := []struct {
		name                 string
		signal               telemetrytypes.Signal
		attribute            string
		expectedProgram      string
		expectedErrorMessage string
	}{
		{name: "SpanColumn", signal: telemetrytypes.SignalTraces, attribute: "duration_nano", expectedProgram: "duration_nano"},
		{name: "NumberAttribute_Cast", signal: telemetrytypes.SignalTraces, attribute: "order.amount", expectedProgram: "float(attributes['order.amount'])"},
		{name: "QualifiedAttribute_UnknownToMetadata_Cast", signal: telemetrytypes.SignalTraces, attribute: "attribute.retry.count", expectedProgram: "float(attributes['retry.count'])"},
		{name: "Logs_NumberAttribute_Cast", signal: telemetrytypes.SignalLogs, attribute: "log.duration", expectedProgram: "float(attributes['log.duration'])"},
		{name: "Logs_SeverityNumber", signal: telemetrytypes.SignalLogs, attribute: "severity_number", expectedProgram: "severity_number"},
		{name: "TextColumn_Error", signal: telemetrytypes.SignalTraces, attribute: "kind_string", expectedErrorMessage: "aggregation.spec.attribute: `kind_string` is not a number"},
		{name: "BoolAttribute_Error", signal: telemetrytypes.SignalTraces, attribute: "cache.hit", expectedErrorMessage: "aggregation.spec.attribute: `cache.hit` holds true or false, not a number"},
		{name: "UnknownKey_Error", signal: telemetrytypes.SignalTraces, attribute: "order.amt", expectedErrorMessage: "aggregation.spec.attribute: key `order.amt` not found"},
		{name: "ColumnAndAttribute_Error", signal: telemetrytypes.SignalTraces, attribute: "http_method", expectedErrorMessage: "aggregation.spec.attribute: `http_method` is ambiguous; qualify it as resource.http_method, attribute.http_method or the field it names"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			program, err := compiler.CompileValue(context.Background(), valuer.GenerateUUID(), testCase.signal, testCase.attribute)

			if testCase.expectedErrorMessage != "" {
				assert.EqualError(t, err, testCase.expectedErrorMessage)
				return
			}
			require.NoError(t, err)
			assert.Equal(t, testCase.expectedProgram, program)
		})
	}
}

func TestResolveLabels(t *testing.T) {
	metadataStore := telemetrytypestest.NewMockMetadataStore()
	for _, fields := range []map[string]telemetrytypes.TelemetryFieldKey{tracestelemetryschema.IntrinsicFields, tracestelemetryschema.CalculatedFields, logstelemetryschema.IntrinsicFields} {
		for _, field := range fields {
			metadataStore.SetKey(&field)
		}
	}
	metadataStore.SetKeys([]*telemetrytypes.TelemetryFieldKey{
		{Name: "service.name", Signal: telemetrytypes.SignalTraces, FieldContext: telemetrytypes.FieldContextResource, FieldDataType: telemetrytypes.FieldDataTypeString},
		{Name: "http.route", Signal: telemetrytypes.SignalTraces, FieldContext: telemetrytypes.FieldContextAttribute, FieldDataType: telemetrytypes.FieldDataTypeString},
		{Name: "http_method", Signal: telemetrytypes.SignalTraces, FieldContext: telemetrytypes.FieldContextAttribute, FieldDataType: telemetrytypes.FieldDataTypeString},
		{Name: "service.name", Signal: telemetrytypes.SignalLogs, FieldContext: telemetrytypes.FieldContextResource, FieldDataType: telemetrytypes.FieldDataTypeString},
		{Name: "reason", Signal: telemetrytypes.SignalLogs, FieldContext: telemetrytypes.FieldContextAttribute, FieldDataType: telemetrytypes.FieldDataTypeString},
	})
	compiler := exprcompiler.New(metadataStore)

	testCases := []struct {
		name                 string
		signal               telemetrytypes.Signal
		labels               []string
		expectedLabels       []string
		expectedErrorMessage string
	}{
		{name: "AttributeAndResource", signal: telemetrytypes.SignalTraces, labels: []string{"http.route", "service.name"}, expectedLabels: []string{"attribute.http.route", "resource.service.name"}},
		{name: "ColumnAndAttribute_Attribute", signal: telemetrytypes.SignalTraces, labels: []string{"http_method"}, expectedLabels: []string{"attribute.http_method"}},
		{name: "QualifiedAttribute_UnknownToMetadata", signal: telemetrytypes.SignalTraces, labels: []string{"attribute.feature.flag"}, expectedLabels: []string{"attribute.feature.flag"}},
		{name: "Logs_AttributeAndResource", signal: telemetrytypes.SignalLogs, labels: []string{"reason", "service.name"}, expectedLabels: []string{"attribute.reason", "resource.service.name"}},
		{name: "NoLabels", signal: telemetrytypes.SignalTraces, labels: []string{}, expectedLabels: []string{}},
		{name: "SpanColumn_Error", signal: telemetrytypes.SignalTraces, labels: []string{"kind_string"}, expectedErrorMessage: "labels: `kind_string` is a field of the traces, not an attribute, and cannot be a label"},
		{name: "UnknownKey_Error", signal: telemetrytypes.SignalTraces, labels: []string{"http.route", "http.methd"}, expectedErrorMessage: "labels: key `http.methd` not found"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			labels, err := compiler.ResolveLabels(context.Background(), valuer.GenerateUUID(), testCase.signal, testCase.labels)

			if testCase.expectedErrorMessage != "" {
				assert.EqualError(t, err, testCase.expectedErrorMessage)
				return
			}
			require.NoError(t, err)
			assert.Equal(t, testCase.expectedLabels, labels)
		})
	}
}
