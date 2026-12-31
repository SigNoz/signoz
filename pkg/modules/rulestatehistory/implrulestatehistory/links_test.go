package implrulestatehistory

import (
	"context"
	"net/url"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/instrumentation/instrumentationtest"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/rulestatehistorytypes"
	"github.com/SigNoz/signoz/pkg/types/ruletypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

func TestRelatedLinkBuilderLinks(t *testing.T) {
	start := time.UnixMilli(1705468620000)
	end := time.UnixMilli(1705468920000)
	logger := instrumentationtest.New().Logger()

	testCases := []struct {
		name              string
		alertType         ruletypes.AlertType
		signal            telemetrytypes.Signal
		condition         *ruletypes.RuleCondition
		labels            rulestatehistorytypes.LabelsString
		expectedField     string
		expectedComposite string
	}{
		{
			name:      "RegularLogs_PopulatesRelatedLogsLink",
			alertType: ruletypes.AlertTypeLogs,
			signal:    telemetrytypes.SignalLogs,
			condition: &ruletypes.RuleCondition{
				SelectedQuery: "A",
				CompositeQuery: &ruletypes.AlertCompositeQuery{
					Queries: []qbtypes.QueryEnvelope{{
						Type: qbtypes.QueryTypeBuilder,
						Spec: qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]{
							Name:   "A",
							Signal: telemetrytypes.SignalLogs,
							Filter: &qbtypes.Filter{Expression: "severity_text = 'ERROR'"},
						},
					}},
				},
			},
			labels:            `{"service.name":"billing"}`,
			expectedField:     "logs",
			expectedComposite: `{"queryType":"builder","builder":{"queryData":[{"dataSource":"logs","filter":{"expression":"(severity_text='ERROR') AND service.name='billing'"}}],"queryFormulas":[]}}`,
		},
		{
			name:      "AuditLogs_PopulatesRelatedAuditLogsLink",
			alertType: ruletypes.AlertTypeLogs,
			signal:    telemetrytypes.SignalLogs,
			condition: &ruletypes.RuleCondition{
				SelectedQuery: "A",
				CompositeQuery: &ruletypes.AlertCompositeQuery{
					Queries: []qbtypes.QueryEnvelope{{
						Type: qbtypes.QueryTypeBuilder,
						Spec: qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]{
							Name:   "A",
							Signal: telemetrytypes.SignalLogs,
							Source: telemetrytypes.SourceAudit,
							Filter: &qbtypes.Filter{Expression: "signoz.audit.outcome = 'failure'"},
						},
					}},
				},
			},
			labels:            `{"signoz.principal.email":"alice@acme.com"}`,
			expectedField:     "audit_logs",
			expectedComposite: `{"queryType":"builder","builder":{"queryData":[{"dataSource":"logs","source":"audit","filter":{"expression":"(signoz.audit.outcome='failure') AND signoz.principal.email='alice@acme.com'"}}],"queryFormulas":[]}}`,
		},
		{
			name:      "MixedSourceLogsFormula_UsesFirstQuerySource",
			alertType: ruletypes.AlertTypeLogs,
			signal:    telemetrytypes.SignalLogs,
			condition: &ruletypes.RuleCondition{
				SelectedQuery: "F1",
				CompositeQuery: &ruletypes.AlertCompositeQuery{
					Queries: []qbtypes.QueryEnvelope{
						{
							Type: qbtypes.QueryTypeBuilder,
							Spec: qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]{
								Name:   "A",
								Signal: telemetrytypes.SignalLogs,
								Source: telemetrytypes.SourceAudit,
								Filter: &qbtypes.Filter{Expression: "signoz.audit.verb = 'delete'"},
							},
						},
						{
							Type: qbtypes.QueryTypeBuilder,
							Spec: qbtypes.QueryBuilderQuery[qbtypes.LogAggregation]{
								Name:   "B",
								Signal: telemetrytypes.SignalLogs,
								Filter: &qbtypes.Filter{Expression: "severity_text = 'WARN'"},
							},
						},
						{
							Type: qbtypes.QueryTypeFormula,
							Spec: qbtypes.QueryBuilderFormula{Name: "F1", Expression: "A / B"},
						},
					},
				},
			},
			labels:            `{}`,
			expectedField:     "audit_logs",
			expectedComposite: `{"queryType":"builder","builder":{"queryData":[{"dataSource":"logs","source":"audit","filter":{"expression":"(signoz.audit.verb='delete') OR (severity_text='WARN')"}}],"queryFormulas":[]}}`,
		},
		{
			name:      "ClickHouseSQLLogs_FallsBackToRelatedLogsLink",
			alertType: ruletypes.AlertTypeLogs,
			signal:    telemetrytypes.SignalLogs,
			condition: &ruletypes.RuleCondition{
				CompositeQuery: &ruletypes.AlertCompositeQuery{
					Queries: []qbtypes.QueryEnvelope{{
						Type: qbtypes.QueryTypeClickHouseSQL,
						Spec: qbtypes.ClickHouseQuery{Name: "A"},
					}},
				},
			},
			labels:            `{"service.name":"gateway"}`,
			expectedField:     "logs",
			expectedComposite: `{"queryType":"builder","builder":{"queryData":[{"dataSource":"logs","filter":{"expression":"service.name='gateway'"}}],"queryFormulas":[]}}`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			builder := &relatedLinkBuilder{
				alertType: testCase.alertType,
				signal:    testCase.signal,
				condition: testCase.condition,
				logger:    logger,
			}

			links := builder.links(context.Background(), testCase.labels, start, end)

			var encoded string
			switch testCase.expectedField {
			case "logs":
				assert.NotEmpty(t, links.RelatedLogsLink)
				assert.Empty(t, links.RelatedAuditLogsLink)
				assert.Empty(t, links.RelatedTracesLink)
				assert.Empty(t, links.RelatedAITracesLink)
				encoded = links.RelatedLogsLink
			case "audit_logs":
				assert.NotEmpty(t, links.RelatedAuditLogsLink)
				assert.Empty(t, links.RelatedLogsLink)
				assert.Empty(t, links.RelatedTracesLink)
				assert.Empty(t, links.RelatedAITracesLink)
				encoded = links.RelatedAuditLogsLink
			}

			values, err := url.ParseQuery(encoded)
			require.NoError(t, err)
			assert.Equal(t, "1705468620000", values.Get("startTime"))
			assert.Equal(t, "1705468920000", values.Get("endTime"))
			compositeQuery, err := url.QueryUnescape(values.Get("compositeQuery"))
			require.NoError(t, err)
			assert.JSONEq(t, testCase.expectedComposite, compositeQuery)
		})
	}
}
