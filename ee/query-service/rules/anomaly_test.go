package rules

import (
	"context"
	"net/url"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/instrumentation/instrumentationtest"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/ruletypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"

	"github.com/SigNoz/signoz/ee/anomaly"
)

// mockAnomalyProvider is a mock implementation of anomaly.Provider for testing.
// We need this because the anomaly provider makes 6 different queries for various
// time periods (current, past period, current season, past season, past 2 seasons,
// past 3 seasons), making it cumbersome to create mock data.
type mockAnomalyProvider struct {
	responses []*anomaly.AnomaliesResponse
	callCount int
}

func (m *mockAnomalyProvider) GetAnomalies(ctx context.Context, orgID valuer.UUID, req *anomaly.AnomaliesRequest) (*anomaly.AnomaliesResponse, error) {
	if m.callCount >= len(m.responses) {
		return &anomaly.AnomaliesResponse{Results: []*qbtypes.TimeSeriesData{}}, nil
	}
	resp := m.responses[m.callCount]
	m.callCount++
	return resp, nil
}

func TestAnomalyRule_NoData_AlertOnAbsent(t *testing.T) {
	// Test basic AlertOnAbsent functionality (without AbsentFor grace period)

	baseTime := time.Unix(1700000000, 0)
	evalWindow := valuer.MustParseTextDuration("5m")
	evalTime := baseTime.Add(5 * time.Minute)

	target := 500.0

	postableRule := ruletypes.PostableRule{
		AlertName: valuer.NewDisplayName("Test anomaly no data"),
		AlertType: ruletypes.AlertTypeMetric,
		RuleType:  ruletypes.RuleTypeAnomaly,
		Evaluation: &ruletypes.EvaluationEnvelope{Kind: ruletypes.RollingEvaluation, Spec: ruletypes.RollingWindow{
			EvalWindow: evalWindow,
			Frequency:  valuer.MustParseTextDuration("1m"),
		}},
		RuleCondition: &ruletypes.RuleCondition{
			CompositeQuery: &ruletypes.AlertCompositeQuery{
				QueryType: ruletypes.QueryTypeBuilder,
				Queries: []qbtypes.QueryEnvelope{{
					Type: qbtypes.QueryTypeBuilder,
					Spec: qbtypes.QueryBuilderQuery[qbtypes.MetricAggregation]{
						Name:   "A",
						Signal: telemetrytypes.SignalMetrics,
					},
				}},
			},
			SelectedQuery: "A",
			Seasonality:   ruletypes.SeasonalityDaily,
			Thresholds: &ruletypes.RuleThresholdData{
				Kind: ruletypes.BasicThresholdKind,
				Spec: ruletypes.BasicRuleThresholds{{
					Name:            "Test anomaly no data",
					TargetValue:     &target,
					MatchType:       ruletypes.AtleastOnce,
					CompareOperator: ruletypes.ValueIsAbove,
				}},
			},
		},
	}

	responseNoData := &anomaly.AnomaliesResponse{
		Results: []*qbtypes.TimeSeriesData{
			{
				QueryName: "A",
				Aggregations: []*qbtypes.AggregationBucket{{
					AnomalyScores: []*qbtypes.TimeSeries{},
				}},
			},
		},
	}

	cases := []struct {
		description   string
		alertOnAbsent bool
		expectAlerts  int
	}{
		{
			description:   "AlertOnAbsent=false",
			alertOnAbsent: false,
			expectAlerts:  0,
		},
		{
			description:   "AlertOnAbsent=true",
			alertOnAbsent: true,
			expectAlerts:  1,
		},
	}

	logger := instrumentationtest.New().Logger()

	for _, c := range cases {
		t.Run(c.description, func(t *testing.T) {
			postableRule.RuleCondition.AlertOnAbsent = c.alertOnAbsent

			rule, err := NewAnomalyRule(
				"test-anomaly-rule",
				valuer.GenerateUUID(),
				&postableRule,
				nil,
				logger,
				mustParseURL(t, "http://localhost:8000"),
			)
			require.NoError(t, err)

			rule.provider = &mockAnomalyProvider{
				responses: []*anomaly.AnomaliesResponse{responseNoData},
			}

			alertsFound, err := rule.Eval(context.Background(), evalTime)
			require.NoError(t, err)
			assert.Equal(t, c.expectAlerts, alertsFound)
			for _, item := range rule.Active {
				assert.Empty(t, item.Annotations.Get(ruletypes.AnnotationValue))
				assert.Empty(t, item.Annotations.Get(ruletypes.AnnotationThresholdValue))
			}
		})
	}
}

func TestAnomalyRule_ValueAndThresholdAnnotations(t *testing.T) {
	baseTime := time.Unix(1700000000, 0)
	evalTime := baseTime.Add(5 * time.Minute)

	target := 2.0

	postableRule := ruletypes.PostableRule{
		AlertName: valuer.NewDisplayName("Test anomaly value"),
		AlertType: ruletypes.AlertTypeMetric,
		RuleType:  ruletypes.RuleTypeAnomaly,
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
						Name:   "A",
						Signal: telemetrytypes.SignalMetrics,
					},
				}},
			},
			SelectedQuery: "A",
			Seasonality:   ruletypes.SeasonalityDaily,
			Thresholds: &ruletypes.RuleThresholdData{
				Kind: ruletypes.BasicThresholdKind,
				Spec: ruletypes.BasicRuleThresholds{{
					Name:            "Test anomaly value",
					TargetValue:     &target,
					MatchType:       ruletypes.AtleastOnce,
					CompareOperator: ruletypes.ValueIsAbove,
				}},
			},
		},
		Annotations: map[string]string{
			"summary":     "{{$value}}",
			"description": "{{$threshold}}",
		},
	}

	response := &anomaly.AnomaliesResponse{
		Results: []*qbtypes.TimeSeriesData{
			{
				QueryName: "A",
				Aggregations: []*qbtypes.AggregationBucket{{
					AnomalyScores: []*qbtypes.TimeSeries{{
						Labels: []*qbtypes.Label{{Key: telemetrytypes.TelemetryFieldKey{Name: "service.name"}, Value: "checkout"}},
						Values: []*qbtypes.TimeSeriesValue{
							{Timestamp: baseTime.Add(1 * time.Minute).UnixMilli(), Value: 1.5},
							{Timestamp: baseTime.Add(2 * time.Minute).UnixMilli(), Value: 3.5},
						},
					}},
				}},
			},
		},
	}

	rule, err := NewAnomalyRule("test-anomaly-rule", valuer.GenerateUUID(), &postableRule, nil, instrumentationtest.New().Logger(), mustParseURL(t, "http://localhost:8000"))
	require.NoError(t, err)

	rule.provider = &mockAnomalyProvider{responses: []*anomaly.AnomaliesResponse{response}}

	alertsFound, err := rule.Eval(context.Background(), evalTime)
	require.NoError(t, err)
	require.Equal(t, 1, alertsFound)

	for _, item := range rule.Active {
		value := item.Annotations.Get(ruletypes.AnnotationValue)
		assert.NotEmpty(t, value)
		assert.Equal(t, item.Annotations.Get("summary"), value)

		threshold := item.Annotations.Get(ruletypes.AnnotationThresholdValue)
		assert.NotEmpty(t, threshold)
		assert.Equal(t, item.Annotations.Get("description"), threshold)
	}
}

func TestAnomalyRule_NoData_AbsentFor(t *testing.T) {
	// Test missing data alert with AbsentFor grace period
	// 1. Call Eval with data at time t1, to populate lastTimestampWithDatapoints
	// 2. Call Eval without data at time t2
	// 3. Alert fires only if t2 - t1 > AbsentFor

	baseTime := time.Unix(1700000000, 0)
	evalWindow := valuer.MustParseTextDuration("5m")

	// Set target higher than test data so regular threshold alerts don't fire
	target := 500.0

	postableRule := ruletypes.PostableRule{
		AlertName: valuer.NewDisplayName("Test anomaly no data with AbsentFor"),
		AlertType: ruletypes.AlertTypeMetric,
		RuleType:  ruletypes.RuleTypeAnomaly,
		Evaluation: &ruletypes.EvaluationEnvelope{Kind: ruletypes.RollingEvaluation, Spec: ruletypes.RollingWindow{
			EvalWindow: evalWindow,
			Frequency:  valuer.MustParseTextDuration("1m"),
		}},
		RuleCondition: &ruletypes.RuleCondition{
			AlertOnAbsent: true,
			CompositeQuery: &ruletypes.AlertCompositeQuery{
				QueryType: ruletypes.QueryTypeBuilder,
				Queries: []qbtypes.QueryEnvelope{{
					Type: qbtypes.QueryTypeBuilder,
					Spec: qbtypes.QueryBuilderQuery[qbtypes.MetricAggregation]{
						Name:   "A",
						Signal: telemetrytypes.SignalMetrics,
					},
				}},
			},
			SelectedQuery: "A",
			Seasonality:   ruletypes.SeasonalityDaily,
			Thresholds: &ruletypes.RuleThresholdData{
				Kind: ruletypes.BasicThresholdKind,
				Spec: ruletypes.BasicRuleThresholds{{
					Name:            "Test anomaly no data with AbsentFor",
					TargetValue:     &target,
					MatchType:       ruletypes.AtleastOnce,
					CompareOperator: ruletypes.ValueIsAbove,
				}},
			},
		},
	}

	responseNoData := &anomaly.AnomaliesResponse{
		Results: []*qbtypes.TimeSeriesData{
			{
				QueryName: "A",
				Aggregations: []*qbtypes.AggregationBucket{{
					AnomalyScores: []*qbtypes.TimeSeries{},
				}},
			},
		},
	}

	cases := []struct {
		description        string
		absentFor          uint64
		timeBetweenEvals   time.Duration
		expectAlertOnEval2 int
	}{
		{
			description:        "WithinGracePeriod",
			absentFor:          5,
			timeBetweenEvals:   4 * time.Minute,
			expectAlertOnEval2: 0,
		},
		{
			description:        "AfterGracePeriod",
			absentFor:          5,
			timeBetweenEvals:   6 * time.Minute,
			expectAlertOnEval2: 1,
		},
	}

	logger := instrumentationtest.New().Logger()

	for _, c := range cases {
		t.Run(c.description, func(t *testing.T) {
			postableRule.RuleCondition.AbsentFor = c.absentFor

			t1 := baseTime.Add(5 * time.Minute)
			t2 := t1.Add(c.timeBetweenEvals)

			responseWithData := &anomaly.AnomaliesResponse{
				Results: []*qbtypes.TimeSeriesData{
					{
						QueryName: "A",
						Aggregations: []*qbtypes.AggregationBucket{{
							AnomalyScores: []*qbtypes.TimeSeries{
								{
									Labels: []*qbtypes.Label{
										{
											Key:   telemetrytypes.TelemetryFieldKey{Name: "Test"},
											Value: "labels",
										},
									},
									Values: []*qbtypes.TimeSeriesValue{
										{Timestamp: baseTime.UnixMilli(), Value: 1.0},
										{Timestamp: baseTime.Add(time.Minute).UnixMilli(), Value: 1.5},
									},
								},
							},
						}},
					},
				},
			}

			externalURL := mustParseURL(t, "http://localhost:8000")
			rule, err := NewAnomalyRule("test-anomaly-rule", valuer.GenerateUUID(), &postableRule, nil, logger, externalURL)
			require.NoError(t, err)

			rule.provider = &mockAnomalyProvider{
				responses: []*anomaly.AnomaliesResponse{responseWithData, responseNoData},
			}

			alertsFound1, err := rule.Eval(context.Background(), t1)
			require.NoError(t, err)
			assert.Equal(t, 0, alertsFound1, "First eval with data should not alert")

			alertsFound2, err := rule.Eval(context.Background(), t2)
			require.NoError(t, err)
			assert.Equal(t, c.expectAlertOnEval2, alertsFound2)
		})
	}
}

func TestAnomalyRuleEval_RecoveryTarget_ActiveAlerts(t *testing.T) {
	target := 3.0
	recoveryTarget := 2.0

	postableRule := ruletypes.PostableRule{
		AlertName: valuer.NewDisplayName("Recovery test"),
		AlertType: ruletypes.AlertTypeMetric,
		RuleType:  ruletypes.RuleTypeAnomaly,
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
						Name:   "A",
						Signal: telemetrytypes.SignalMetrics,
					},
				}},
			},
			SelectedQuery: "A",
			Seasonality:   ruletypes.SeasonalityDaily,
			Thresholds: &ruletypes.RuleThresholdData{
				Kind: ruletypes.BasicThresholdKind,
				Spec: ruletypes.BasicRuleThresholds{{
					Name:            "critical",
					TargetValue:     &target,
					RecoveryTarget:  &recoveryTarget,
					MatchType:       ruletypes.AtleastOnce,
					CompareOperator: ruletypes.ValueIsAbove,
				}},
			},
		},
	}

	firstEvalTime := time.Unix(1700000000, 0).Add(5 * time.Minute)
	secondEvalTime := firstEvalTime.Add(time.Minute)

	type seriesScore struct {
		service string
		score   float64
	}

	testCases := []struct {
		name             string
		firstEvalScores  []seriesScore
		secondEvalScores []seriesScore
		expectedStates   map[string]ruletypes.AlertState
	}{
		{
			name:             "ActiveAlert_ScoreBetweenRecoveryAndTarget_Recovering",
			firstEvalScores:  []seriesScore{{"checkout", 4}},
			secondEvalScores: []seriesScore{{"checkout", 2.5}},
			expectedStates:   map[string]ruletypes.AlertState{"checkout": ruletypes.StateRecovering},
		},
		{
			name:             "NoActiveAlert_ScoreBetweenRecoveryAndTarget_NoAlert",
			firstEvalScores:  []seriesScore{{"cart", 1}},
			secondEvalScores: []seriesScore{{"cart", 2.5}},
			expectedStates:   map[string]ruletypes.AlertState{},
		},
		{
			name:             "ActiveAlert_ScoreAboveTarget_Firing",
			firstEvalScores:  []seriesScore{{"inventory", 4}},
			secondEvalScores: []seriesScore{{"inventory", 5}},
			expectedStates:   map[string]ruletypes.AlertState{"inventory": ruletypes.StateFiring},
		},
		{
			name:             "MixedSeries_ScoreBetweenRecoveryAndTarget_OnlyActiveSeriesRecovering",
			firstEvalScores:  []seriesScore{{"payments", 4}, {"search", 1}, {"shipping", 6}},
			secondEvalScores: []seriesScore{{"payments", 2.5}, {"search", 2.5}, {"shipping", 2.8}},
			expectedStates: map[string]ruletypes.AlertState{
				"payments": ruletypes.StateRecovering,
				"shipping": ruletypes.StateRecovering,
			},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			responses := make([]*anomaly.AnomaliesResponse, 0, 2)
			for _, scores := range [][]seriesScore{testCase.firstEvalScores, testCase.secondEvalScores} {
				anomalyScores := make([]*qbtypes.TimeSeries, 0, len(scores))
				for _, score := range scores {
					anomalyScores = append(anomalyScores, &qbtypes.TimeSeries{
						Labels: []*qbtypes.Label{{Key: telemetrytypes.TelemetryFieldKey{Name: "service"}, Value: score.service}},
						Values: []*qbtypes.TimeSeriesValue{{Timestamp: firstEvalTime.UnixMilli(), Value: score.score}},
					})
				}
				responses = append(responses, &anomaly.AnomaliesResponse{
					Results: []*qbtypes.TimeSeriesData{{
						QueryName:    "A",
						Aggregations: []*qbtypes.AggregationBucket{{AnomalyScores: anomalyScores}},
					}},
				})
			}

			rule, err := NewAnomalyRule("recovery-anomaly-rule", valuer.GenerateUUID(), &postableRule, nil, instrumentationtest.New().Logger(), mustParseURL(t, "http://localhost:8000"))
			require.NoError(t, err)
			rule.provider = &mockAnomalyProvider{responses: responses}

			_, err = rule.Eval(context.Background(), firstEvalTime)
			require.NoError(t, err)
			_, err = rule.Eval(context.Background(), secondEvalTime)
			require.NoError(t, err)

			actualStates := map[string]ruletypes.AlertState{}
			for _, alert := range rule.Active {
				actualStates[alert.QueryResultLabels.Map()["service"]] = alert.State
			}
			assert.Equal(t, testCase.expectedStates, actualStates)
		})
	}
}

func mustParseURL(t *testing.T, raw string) *url.URL {
	t.Helper()
	u, err := url.Parse(raw)
	require.NoError(t, err)
	return u
}
