package rules

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/instrumentation/instrumentationtest"
	"github.com/SigNoz/signoz/pkg/querier"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlstoretest"
	"github.com/SigNoz/signoz/pkg/types/metrictypes"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/ruletypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type failingQuerier struct{ querier.Querier }

func (failingQuerier) QueryRange(context.Context, valuer.UUID, *qbtypes.QueryRangeRequest) (*qbtypes.QueryRangeResponse, error) {
	return nil, errors.New("clickhouse unavailable")
}

func TestTaskEvalResendsFiringAlertsWhenRuleEvalFails(t *testing.T) {
	newTask := map[string]func(Rule, *ManagerOptions, NotifyFunc) Task{
		"RuleTask": func(r Rule, o *ManagerOptions, n NotifyFunc) Task {
			return NewRuleTask("task", "", time.Minute, []Rule{r}, o, n)
		},
		"PromRuleTask": func(r Rule, o *ManagerOptions, n NotifyFunc) Task {
			return NewPromRuleTask("task", "", time.Minute, []Rule{r}, o, n)
		},
	}

	for name, build := range newTask {
		t.Run(name, func(t *testing.T) {
			target := 1.0
			postableRule := ruletypes.PostableRule{
				AlertName: valuer.NewDisplayName("eval failure"),
				AlertType: ruletypes.AlertTypeMetric,
				RuleType:  ruletypes.RuleTypeThreshold,
				Evaluation: &ruletypes.EvaluationEnvelope{Kind: ruletypes.RollingEvaluation, Spec: ruletypes.RollingWindow{
					EvalWindow: valuer.MustParseTextDuration("5m"),
					Frequency:  valuer.MustParseTextDuration("1m"),
				}},
				RuleCondition: &ruletypes.RuleCondition{
					CompositeQuery: &ruletypes.AlertCompositeQuery{
						QueryType: ruletypes.QueryTypeBuilder,
						Queries: []qbtypes.QueryEnvelope{{
							Type: qbtypes.QueryTypeBuilder,
							Spec: qbtypes.QueryBuilderQuery[qbtypes.MetricAggregation]{
								Name:         "A",
								StepInterval: qbtypes.Step{Duration: time.Minute},
								Aggregations: []qbtypes.MetricAggregation{{
									MetricName:       "probe_success",
									TimeAggregation:  metrictypes.TimeAggregationLatest,
									SpaceAggregation: metrictypes.SpaceAggregationSum,
								}},
								Signal: telemetrytypes.SignalMetrics,
							},
						}},
					},
					Thresholds: &ruletypes.RuleThresholdData{
						Kind: ruletypes.BasicThresholdKind,
						Spec: ruletypes.BasicRuleThresholds{{
							Name:            "critical",
							TargetValue:     &target,
							MatchType:       ruletypes.AtleastOnce,
							CompareOperator: ruletypes.ValueIsAbove,
						}},
					},
				},
			}

			sqlStore := sqlstoretest.New(sqlstore.Config{Provider: "sqlite"}, sqlmock.QueryMatcherRegexp)
			orgID := valuer.GenerateUUID()
			sqlStore.Mock().
				ExpectQuery("SELECT (.+) FROM (.+)organizations(.+) LIMIT (.+)").
				WillReturnRows(sqlStore.Mock().NewRows([]string{"id"}).AddRow(orgID.StringValue()))

			logger := instrumentationtest.New().Logger()
			rule, err := NewThresholdRule("rule-id", orgID, &postableRule, failingQuerier{}, logger, mustParseURL(t, "http://localhost:8080"), WithSQLStore(sqlStore))
			require.NoError(t, err)

			now := time.Now()
			rule.Active[1] = &ruletypes.Alert{
				State:      ruletypes.StateFiring,
				FiredAt:    now.Add(-10 * time.Minute),
				LastSentAt: now.Add(-5 * time.Minute),
				ValidUntil: now.Add(-time.Minute),
			}

			var sent []*ruletypes.Alert
			notify := func(_ context.Context, _ string, alerts ...*ruletypes.Alert) {
				sent = append(sent, alerts...)
			}
			task := build(rule, &ManagerOptions{Logger: logger, ResendDelay: time.Minute}, notify)
			task.Eval(context.Background(), now)

			require.Len(t, sent, 1)
			require.Equal(t, ruletypes.StateFiring, sent[0].State)
			require.True(t, sent[0].ValidUntil.After(now))
		})
	}
}
