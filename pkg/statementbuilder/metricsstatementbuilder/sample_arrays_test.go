package metricsstatementbuilder

import (
	"context"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/telemetryschema/metricstelemetryschema"
	"github.com/SigNoz/signoz/pkg/types/metrictypes"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestBuildTemporalAggCumulativeOrUnspecified(t *testing.T) {
	testCases := []struct {
		name            string
		timeAggregation metrictypes.TimeAggregation
		samplesTable    string
		step            time.Duration
		contains        []string
		notContains     []string
	}{
		{
			name:            "Rate_RawSamples_OneMinuteStep_SampleArrays",
			timeAggregation: metrictypes.TimeAggregationRate,
			samplesTable:    metricstelemetryschema.SamplesV4TableName,
			step:            time.Minute,
			contains:        []string{"series_points", "current.2 - previous.2) / (current.1 - previous.1)", "toIntervalSecond(60)"},
			notContains:     []string{"rate_window"},
		},
		{
			name:            "Increase_BufferedSamples_ShortStep_SampleArrays",
			timeAggregation: metrictypes.TimeAggregationIncrease,
			samplesTable:    metricstelemetryschema.SamplesV4BufferTableName,
			step:            10 * time.Second,
			contains:        []string{"series_points", "current.2 - previous.2)), arrayPopBack"},
			notContains:     []string{"rate_window", "current.1 - previous.1"},
		},
		{
			name:            "Rate_RawSamples_LongStep_Window",
			timeAggregation: metrictypes.TimeAggregationRate,
			samplesTable:    metricstelemetryschema.SamplesV4TableName,
			step:            2 * time.Minute,
			contains:        []string{RateTmpl, "GROUP BY fingerprint, ts ORDER BY fingerprint, ts"},
			notContains:     []string{"series_points"},
		},
		{
			name:            "Increase_RawSamples_LongStep_Window",
			timeAggregation: metrictypes.TimeAggregationIncrease,
			samplesTable:    metricstelemetryschema.SamplesV4TableName,
			step:            2 * time.Minute,
			contains:        []string{IncreaseTmpl, "GROUP BY fingerprint, ts ORDER BY fingerprint, ts"},
			notContains:     []string{"series_points"},
		},
		{
			name:            "Rate_AggregatedSamples_Window",
			timeAggregation: metrictypes.TimeAggregationRate,
			samplesTable:    metricstelemetryschema.SamplesV4Agg5mTableName,
			step:            time.Minute,
			contains:        []string{RateTmpl, "max(max)"},
			notContains:     []string{"series_points"},
		},
		{
			name:            "Average_RawSamples_GroupsOnly",
			timeAggregation: metrictypes.TimeAggregationAvg,
			samplesTable:    metricstelemetryschema.SamplesV4TableName,
			step:            time.Minute,
			contains:        []string{"avg(value)"},
			notContains:     []string{"series_points", "rate_window"},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			query := qbtypes.QueryBuilderQuery[qbtypes.MetricAggregation]{
				StepInterval: qbtypes.Step{Duration: testCase.step},
				Aggregations: []qbtypes.MetricAggregation{{
					MetricName:      "requests",
					Temporality:     metrictypes.Cumulative,
					TimeAggregation: testCase.timeAggregation,
				}},
			}

			statement, args, err := (&StatementBuilder{}).buildTemporalAggCumulativeOrUnspecified(
				context.Background(), 1000, 2000, query, []string{"requests"}, testCase.samplesTable,
				"(SELECT fingerprint FROM series WHERE temporality = ?) AS filtered_time_series", []any{"cumulative"},
			)
			require.NoError(t, err)

			assert.Equal(t, []any{"cumulative", "requests", uint64(1000), uint64(2000)}, args)
			for _, fragment := range testCase.contains {
				assert.Contains(t, statement, fragment)
			}
			for _, fragment := range testCase.notContains {
				assert.NotContains(t, statement, fragment)
			}
		})
	}
}
