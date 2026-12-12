package contextlinks

import (
	"net/url"
	"testing"
	"time"

	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/ruletypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestPrepareParamsForLogsV5(t *testing.T) {
	start := time.UnixMilli(1705468620000)
	end := time.UnixMilli(1705468920000)

	testCases := []struct {
		name              string
		whereClause       string
		source            telemetrytypes.Source
		expectedComposite string
	}{
		{
			name:              "RegularLogs_OmitsSource",
			whereClause:       "severity_text='ERROR'",
			source:            telemetrytypes.SourceUnspecified,
			expectedComposite: `{"queryType":"builder","builder":{"queryData":[{"dataSource":"logs","filter":{"expression":"severity_text='ERROR'"}}],"queryFormulas":[]}}`,
		},
		{
			name:              "AuditLogs_SetsAuditSource",
			whereClause:       "signoz.audit.outcome='failure'",
			source:            telemetrytypes.SourceAudit,
			expectedComposite: `{"queryType":"builder","builder":{"queryData":[{"dataSource":"logs","source":"audit","filter":{"expression":"signoz.audit.outcome='failure'"}}],"queryFormulas":[]}}`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			params := PrepareParamsForLogsV5(start, end, testCase.whereClause, testCase.source)
			assert.Equal(t, "1705468620000", params.Get("startTime"))
			assert.Equal(t, "1705468920000", params.Get("endTime"))

			compositeQuery, err := url.QueryUnescape(params.Get("compositeQuery"))
			require.NoError(t, err)
			assert.JSONEq(t, testCase.expectedComposite, compositeQuery)
		})
	}
}

func TestPrepareRuleFilterExpression(t *testing.T) {
	logQuery := qbtypes.QueryEnvelope{
		Type: qbtypes.QueryTypeBuilder,
		Spec: qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]{
			Name:    "A",
			Signal:  telemetrytypes.SignalLogs,
			Filter:  &qbtypes.Filter{Expression: "severity_text = 'ERROR'"},
			GroupBy: []qbtypes.GroupByKey{{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: "service.name"}}},
		},
	}
	hiddenLogQuery := qbtypes.QueryEnvelope{
		Type: qbtypes.QueryTypeBuilder,
		Spec: qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]{
			Name:     "B",
			Signal:   telemetrytypes.SignalLogs,
			Disabled: true,
			Filter:   &qbtypes.Filter{Expression: "body CONTAINS 'timeout'"},
		},
	}
	unfilteredLogQuery := qbtypes.QueryEnvelope{
		Type: qbtypes.QueryTypeBuilder,
		Spec: qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]{
			Name:   "C",
			Signal: telemetrytypes.SignalLogs,
		},
	}
	auditLogQuery := qbtypes.QueryEnvelope{
		Type: qbtypes.QueryTypeBuilder,
		Spec: qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]{
			Name:    "G",
			Signal:  telemetrytypes.SignalLogs,
			Source:  telemetrytypes.SourceAudit,
			Filter:  &qbtypes.Filter{Expression: "signoz.audit.outcome = 'failure'"},
			GroupBy: []qbtypes.GroupByKey{{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: "signoz.principal.email"}}},
		},
	}
	secondAuditLogQuery := qbtypes.QueryEnvelope{
		Type: qbtypes.QueryTypeBuilder,
		Spec: qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]{
			Name:     "H",
			Signal:   telemetrytypes.SignalLogs,
			Source:   telemetrytypes.SourceAudit,
			Disabled: true,
			Filter:   &qbtypes.Filter{Expression: "signoz.audit.verb = 'delete'"},
		},
	}
	unfilteredAuditLogQuery := qbtypes.QueryEnvelope{
		Type: qbtypes.QueryTypeBuilder,
		Spec: qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]{
			Name:   "I",
			Signal: telemetrytypes.SignalLogs,
			Source: telemetrytypes.SourceAudit,
		},
	}
	traceQuery := qbtypes.QueryEnvelope{
		Type: qbtypes.QueryTypeBuilder,
		Spec: qbtypes.QueryBuilderQuery[qbtypes.TraceAggregation]{
			Name:   "D",
			Signal: telemetrytypes.SignalTraces,
		},
	}
	promQuery := qbtypes.QueryEnvelope{
		Type: qbtypes.QueryTypePromQL,
		Spec: qbtypes.PromQuery{Name: "E"},
	}
	aiTraceQuery := qbtypes.QueryEnvelope{
		Type: qbtypes.QueryTypeBuilderAI,
		Spec: qbtypes.QueryBuilderQuery[qbtypes.TraceAggregation]{
			Name:    "F",
			Signal:  telemetrytypes.SignalTraces,
			Filter:  &qbtypes.Filter{Expression: "trace.input_tokens > 1000"},
			GroupBy: []qbtypes.GroupByKey{{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: "session.id"}}},
		},
	}
	errorRateFormula := qbtypes.QueryEnvelope{
		Type: qbtypes.QueryTypeFormula,
		Spec: qbtypes.QueryBuilderFormula{Name: "F1", Expression: "B / A * 100"},
	}
	unfilteredFormula := qbtypes.QueryEnvelope{
		Type: qbtypes.QueryTypeFormula,
		Spec: qbtypes.QueryBuilderFormula{Name: "F2", Expression: "A / C"},
	}
	brokenFormula := qbtypes.QueryEnvelope{
		Type: qbtypes.QueryTypeFormula,
		Spec: qbtypes.QueryBuilderFormula{Name: "F3", Expression: "A +"},
	}
	auditFormula := qbtypes.QueryEnvelope{
		Type: qbtypes.QueryTypeFormula,
		Spec: qbtypes.QueryBuilderFormula{Name: "F4", Expression: "H / G * 100"},
	}
	unfilteredAuditFormula := qbtypes.QueryEnvelope{
		Type: qbtypes.QueryTypeFormula,
		Spec: qbtypes.QueryBuilderFormula{Name: "F5", Expression: "G / I"},
	}
	mixedSourceFormula := qbtypes.QueryEnvelope{
		Type: qbtypes.QueryTypeFormula,
		Spec: qbtypes.QueryBuilderFormula{Name: "F6", Expression: "G / A"},
	}

	testCases := []struct {
		name               string
		condition          *ruletypes.RuleCondition
		signal             telemetrytypes.Signal
		labels             map[string]string
		expectedError      bool
		expectedExpression string
		expectedSource     telemetrytypes.Source
		expectedFound      bool
	}{
		{
			name: "SelectedLogsQuery_AmongMixedQueries",
			condition: &ruletypes.RuleCondition{
				SelectedQuery:  "A",
				CompositeQuery: &ruletypes.AlertCompositeQuery{Queries: []qbtypes.QueryEnvelope{promQuery, logQuery, traceQuery}},
			},
			signal:             telemetrytypes.SignalLogs,
			labels:             map[string]string{"service.name": "checkout"},
			expectedExpression: "(severity_text='ERROR') AND service.name='checkout'",
			expectedFound:      true,
		},
		{
			name: "SelectedLogsQuery_LeavesOutUnselectedQuery",
			condition: &ruletypes.RuleCondition{
				SelectedQuery:  "A",
				CompositeQuery: &ruletypes.AlertCompositeQuery{Queries: []qbtypes.QueryEnvelope{logQuery, hiddenLogQuery}},
			},
			signal:             telemetrytypes.SignalLogs,
			labels:             map[string]string{"service.name": "checkout"},
			expectedExpression: "(severity_text='ERROR') AND service.name='checkout'",
			expectedFound:      true,
		},
		{
			name: "SelectedAuditLogsQuery_PreservesAuditSource",
			condition: &ruletypes.RuleCondition{
				SelectedQuery:  "G",
				CompositeQuery: &ruletypes.AlertCompositeQuery{Queries: []qbtypes.QueryEnvelope{logQuery, auditLogQuery}},
			},
			signal:             telemetrytypes.SignalLogs,
			labels:             map[string]string{"signoz.principal.email": "alice@acme.com"},
			expectedExpression: "(signoz.audit.outcome='failure') AND signoz.principal.email='alice@acme.com'",
			expectedSource:     telemetrytypes.SourceAudit,
			expectedFound:      true,
		},
		{
			name: "SelectedAuditFormula_AllAuditInputs",
			condition: &ruletypes.RuleCondition{
				SelectedQuery:  "F4",
				CompositeQuery: &ruletypes.AlertCompositeQuery{Queries: []qbtypes.QueryEnvelope{auditLogQuery, secondAuditLogQuery, auditFormula}},
			},
			signal:             telemetrytypes.SignalLogs,
			labels:             map[string]string{"signoz.principal.email": "bob@acme.com"},
			expectedExpression: "((signoz.audit.outcome='failure') AND signoz.principal.email='bob@acme.com') OR ((signoz.audit.verb='delete') AND signoz.principal.email='bob@acme.com')",
			expectedSource:     telemetrytypes.SourceAudit,
			expectedFound:      true,
		},
		{
			name: "SelectedAuditFormula_UnfilteredAuditInputKeepsSource",
			condition: &ruletypes.RuleCondition{
				SelectedQuery:  "F5",
				CompositeQuery: &ruletypes.AlertCompositeQuery{Queries: []qbtypes.QueryEnvelope{auditLogQuery, unfilteredAuditLogQuery, unfilteredAuditFormula}},
			},
			signal:             telemetrytypes.SignalLogs,
			labels:             map[string]string{},
			expectedExpression: "",
			expectedSource:     telemetrytypes.SourceAudit,
			expectedFound:      true,
		},
		{
			name: "SelectedFormula_MixedLogSources_UsesFirstQuerySource",
			condition: &ruletypes.RuleCondition{
				SelectedQuery:  "F6",
				CompositeQuery: &ruletypes.AlertCompositeQuery{Queries: []qbtypes.QueryEnvelope{auditLogQuery, logQuery, mixedSourceFormula}},
			},
			signal:             telemetrytypes.SignalLogs,
			labels:             map[string]string{},
			expectedExpression: "(signoz.audit.outcome='failure') OR (severity_text='ERROR')",
			expectedSource:     telemetrytypes.SourceAudit,
			expectedFound:      true,
		},
		{
			name: "SelectedFormula_MergesHiddenInputsInCompositeQueryOrder",
			condition: &ruletypes.RuleCondition{
				SelectedQuery:  "F1",
				CompositeQuery: &ruletypes.AlertCompositeQuery{Queries: []qbtypes.QueryEnvelope{hiddenLogQuery, logQuery, errorRateFormula}},
			},
			signal:             telemetrytypes.SignalLogs,
			labels:             map[string]string{"service.name": "checkout"},
			expectedExpression: "((body CONTAINS 'timeout') AND service.name='checkout') OR ((severity_text='ERROR') AND service.name='checkout')",
			expectedFound:      true,
		},
		{
			name: "SelectedFormula_UnfilteredInputMatchesEverything",
			condition: &ruletypes.RuleCondition{
				SelectedQuery:  "F2",
				CompositeQuery: &ruletypes.AlertCompositeQuery{Queries: []qbtypes.QueryEnvelope{logQuery, unfilteredLogQuery, unfilteredFormula}},
			},
			signal:             telemetrytypes.SignalLogs,
			labels:             map[string]string{},
			expectedExpression: "",
			expectedFound:      true,
		},
		{
			name: "SelectedFormula_InvalidExpression",
			condition: &ruletypes.RuleCondition{
				SelectedQuery:  "F3",
				CompositeQuery: &ruletypes.AlertCompositeQuery{Queries: []qbtypes.QueryEnvelope{logQuery, brokenFormula}},
			},
			signal:        telemetrytypes.SignalLogs,
			labels:        map[string]string{},
			expectedError: true,
		},
		{
			name: "NoSelectedQuery_FallsBackToFormula",
			condition: &ruletypes.RuleCondition{
				CompositeQuery: &ruletypes.AlertCompositeQuery{Queries: []qbtypes.QueryEnvelope{logQuery, hiddenLogQuery, errorRateFormula}},
			},
			signal:             telemetrytypes.SignalLogs,
			labels:             map[string]string{"service.name": "checkout"},
			expectedExpression: "((severity_text='ERROR') AND service.name='checkout') OR ((body CONTAINS 'timeout') AND service.name='checkout')",
			expectedFound:      true,
		},
		{
			name: "NoSelectedQuery_OnlyHiddenQueries",
			condition: &ruletypes.RuleCondition{
				CompositeQuery: &ruletypes.AlertCompositeQuery{Queries: []qbtypes.QueryEnvelope{hiddenLogQuery}},
			},
			signal:             telemetrytypes.SignalLogs,
			labels:             map[string]string{},
			expectedExpression: "",
			expectedFound:      false,
		},
		{
			name: "SelectedTracesQuery_WithoutFilter",
			condition: &ruletypes.RuleCondition{
				SelectedQuery:  "D",
				CompositeQuery: &ruletypes.AlertCompositeQuery{Queries: []qbtypes.QueryEnvelope{logQuery, traceQuery}},
			},
			signal:             telemetrytypes.SignalTraces,
			labels:             map[string]string{"service.name": "checkout"},
			expectedExpression: "service.name='checkout'",
			expectedFound:      true,
		},
		{
			name: "SelectedAITraceQuery_CountsAsTraces",
			condition: &ruletypes.RuleCondition{
				SelectedQuery:  "F",
				CompositeQuery: &ruletypes.AlertCompositeQuery{Queries: []qbtypes.QueryEnvelope{logQuery, aiTraceQuery}},
			},
			signal:             telemetrytypes.SignalTraces,
			labels:             map[string]string{"session.id": "s1"},
			expectedExpression: "(trace.input_tokens>1000) AND session.id='s1'",
			expectedFound:      true,
		},
		{
			name: "SelectedQuery_OfAnotherSignal_LabelsOnly",
			condition: &ruletypes.RuleCondition{
				SelectedQuery:  "D",
				CompositeQuery: &ruletypes.AlertCompositeQuery{Queries: []qbtypes.QueryEnvelope{logQuery, traceQuery}},
			},
			signal:             telemetrytypes.SignalLogs,
			labels:             map[string]string{"service.name": "checkout"},
			expectedExpression: "service.name='checkout'",
			expectedFound:      false,
		},
		{
			name: "SelectedQuery_NotABuilderQuery",
			condition: &ruletypes.RuleCondition{
				SelectedQuery:  "E",
				CompositeQuery: &ruletypes.AlertCompositeQuery{Queries: []qbtypes.QueryEnvelope{promQuery}},
			},
			signal:             telemetrytypes.SignalLogs,
			labels:             map[string]string{},
			expectedExpression: "",
			expectedFound:      false,
		},
		{
			name: "UnsupportedSignal_LabelsOnly",
			condition: &ruletypes.RuleCondition{
				SelectedQuery:  "A",
				CompositeQuery: &ruletypes.AlertCompositeQuery{Queries: []qbtypes.QueryEnvelope{logQuery}},
			},
			signal:             telemetrytypes.SignalMetrics,
			labels:             map[string]string{"service.name": "checkout"},
			expectedExpression: "service.name='checkout'",
			expectedFound:      false,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			expression, source, found, err := PrepareRuleFilterExpression(testCase.condition, testCase.signal, testCase.labels)
			if testCase.expectedError {
				assert.Error(t, err)
				return
			}
			require.NoError(t, err)
			assert.Equal(t, testCase.expectedExpression, expression)
			assert.Equal(t, testCase.expectedSource, source)
			assert.Equal(t, testCase.expectedFound, found)
		})
	}
}

func TestPrepareParamsForExceptions(t *testing.T) {
	start := time.UnixMilli(1705468620000)
	end := time.UnixMilli(1705468920000)

	testCases := []struct {
		name          string
		labels        map[string]string
		serviceName   string
		exceptionType string
	}{
		{name: "SQLColumns_SetsServiceAndExceptionType", labels: map[string]string{"serviceName": "checkout", "exceptionType": "TimeoutError"}, serviceName: "checkout", exceptionType: "TimeoutError"},
		{name: "BuilderKeys_SetsServiceAndExceptionType", labels: map[string]string{"service.name": "payments", "exception.type": "ValueError"}, serviceName: "payments", exceptionType: "ValueError"},
		{name: "NoMatchingLabels_SetsTimeOnly", labels: map[string]string{"host": "web-1"}},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			params := PrepareParamsForExceptions(start, end, testCase.labels)

			assert.Equal(t, "1705468620000", params.Get("startTime"))
			assert.Equal(t, "1705468920000", params.Get("endTime"))
			assert.Equal(t, testCase.serviceName, params.Get("serviceName"))
			assert.Equal(t, testCase.exceptionType, params.Get("exceptionType"))
		})
	}
}
