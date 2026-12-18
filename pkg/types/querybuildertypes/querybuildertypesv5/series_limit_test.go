package querybuildertypesv5

import (
	"math"
	"testing"

	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestApplySeriesLimit(t *testing.T) {
	t.Run("Sort by value with limit", func(t *testing.T) {
		// Create test series with different values
		series := []*TimeSeries{
			{
				Labels: []*Label{
					{
						Key: telemetrytypes.TelemetryFieldKey{
							Name:          "service",
							FieldDataType: telemetrytypes.FieldDataTypeString,
						},
						Value: "service-a",
					},
				},
				Values: []*TimeSeriesValue{
					{Timestamp: 1000, Value: 10.0},
				},
			},
			{
				Labels: []*Label{
					{
						Key: telemetrytypes.TelemetryFieldKey{
							Name:          "service",
							FieldDataType: telemetrytypes.FieldDataTypeString,
						},
						Value: "service-b",
					},
				},
				Values: []*TimeSeriesValue{
					{Timestamp: 1000, Value: 50.0},
				},
			},
			{
				Labels: []*Label{
					{
						Key: telemetrytypes.TelemetryFieldKey{
							Name:          "service",
							FieldDataType: telemetrytypes.FieldDataTypeString,
						},
						Value: "service-c",
					},
				},
				Values: []*TimeSeriesValue{
					{Timestamp: 1000, Value: 30.0},
				},
			},
			{
				Labels: []*Label{
					{
						Key: telemetrytypes.TelemetryFieldKey{
							Name:          "service",
							FieldDataType: telemetrytypes.FieldDataTypeString,
						},
						Value: "service-d",
					},
				},
				Values: []*TimeSeriesValue{
					{Timestamp: 1000, Value: 20.0},
				},
			},
		}

		// Sort by value descending with limit of 2
		orderBy := []OrderBy{
			{
				Key: OrderByKey{
					TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{
						Name:          DefaultOrderByKey,
						FieldDataType: telemetrytypes.FieldDataTypeFloat64,
					},
				},
				Direction: OrderDirectionDesc,
			},
		}

		result := ApplySeriesLimit(series, orderBy, 2, 0)

		// Should return top 2 series by value: service-b (50.0), service-c (30.0)
		assert.Len(t, result, 2)

		// First series should be service-b with value 50.0
		assert.Equal(t, "service-b", result[0].Labels[0].Value)
		assert.Equal(t, 50.0, result[0].Values[0].Value)

		// Second series should be service-c with value 30.0
		assert.Equal(t, "service-c", result[1].Labels[0].Value)
		assert.Equal(t, 30.0, result[1].Values[0].Value)
	})

	t.Run("Sort by labels with two keys", func(t *testing.T) {
		// Create test series with different label combinations
		series := []*TimeSeries{
			{
				Labels: []*Label{
					{
						Key: telemetrytypes.TelemetryFieldKey{
							Name:          "service",
							FieldDataType: telemetrytypes.FieldDataTypeString,
						},
						Value: "backend",
					},
					{
						Key: telemetrytypes.TelemetryFieldKey{
							Name:          "environment",
							FieldDataType: telemetrytypes.FieldDataTypeString,
						},
						Value: "prod",
					},
				},
				Values: []*TimeSeriesValue{
					{Timestamp: 1000, Value: 10.0},
				},
			},
			{
				Labels: []*Label{
					{
						Key: telemetrytypes.TelemetryFieldKey{
							Name:          "service",
							FieldDataType: telemetrytypes.FieldDataTypeString,
						},
						Value: "frontend",
					},
					{
						Key: telemetrytypes.TelemetryFieldKey{
							Name:          "environment",
							FieldDataType: telemetrytypes.FieldDataTypeString,
						},
						Value: "dev",
					},
				},
				Values: []*TimeSeriesValue{
					{Timestamp: 1000, Value: 20.0},
				},
			},
			{
				Labels: []*Label{
					{
						Key: telemetrytypes.TelemetryFieldKey{
							Name:          "service",
							FieldDataType: telemetrytypes.FieldDataTypeString,
						},
						Value: "backend",
					},
					{
						Key: telemetrytypes.TelemetryFieldKey{
							Name:          "environment",
							FieldDataType: telemetrytypes.FieldDataTypeString,
						},
						Value: "dev",
					},
				},
				Values: []*TimeSeriesValue{
					{Timestamp: 1000, Value: 30.0},
				},
			},
			{
				Labels: []*Label{
					{
						Key: telemetrytypes.TelemetryFieldKey{
							Name:          "service",
							FieldDataType: telemetrytypes.FieldDataTypeString,
						},
						Value: "frontend",
					},
					{
						Key: telemetrytypes.TelemetryFieldKey{
							Name:          "environment",
							FieldDataType: telemetrytypes.FieldDataTypeString,
						},
						Value: "prod",
					},
				},
				Values: []*TimeSeriesValue{
					{Timestamp: 1000, Value: 40.0},
				},
			},
		}

		// Sort by service (asc) then by environment (desc) with limit of 3
		orderBy := []OrderBy{
			{
				Key: OrderByKey{
					TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{
						Name:          "service",
						FieldDataType: telemetrytypes.FieldDataTypeString,
					},
				},
				Direction: OrderDirectionAsc,
			},
			{
				Key: OrderByKey{
					TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{
						Name:          "environment",
						FieldDataType: telemetrytypes.FieldDataTypeString,
					},
				},
				Direction: OrderDirectionDesc,
			},
		}

		result := ApplySeriesLimit(series, orderBy, 3, 0)

		// Should return 3 series sorted by service (asc), then environment (desc)
		// Expected order:
		// 1. backend + prod
		// 2. backend + dev
		// 3. frontend + prod
		assert.Len(t, result, 3)

		// First: backend + prod
		assert.Equal(t, "backend", result[0].Labels[0].Value)
		assert.Equal(t, "prod", result[0].Labels[1].Value)
		assert.Equal(t, 10.0, result[0].Values[0].Value)

		// Second: backend + dev
		assert.Equal(t, "backend", result[1].Labels[0].Value)
		assert.Equal(t, "dev", result[1].Labels[1].Value)
		assert.Equal(t, 30.0, result[1].Values[0].Value)

		// Third: frontend + prod
		assert.Equal(t, "frontend", result[2].Labels[0].Value)
		assert.Equal(t, "prod", result[2].Labels[1].Value)
		assert.Equal(t, 40.0, result[2].Values[0].Value)
	})

	t.Run("Offset skips the top series before the limit applies", func(t *testing.T) {
		hostKey := telemetrytypes.TelemetryFieldKey{Name: "host", FieldDataType: telemetrytypes.FieldDataTypeString}
		series := []*TimeSeries{
			{Labels: []*Label{{Key: hostKey, Value: "h1"}}, Values: []*TimeSeriesValue{{Timestamp: 1000, Value: 10.0}}},
			{Labels: []*Label{{Key: hostKey, Value: "h2"}}, Values: []*TimeSeriesValue{{Timestamp: 1000, Value: 50.0}}},
			{Labels: []*Label{{Key: hostKey, Value: "h3"}}, Values: []*TimeSeriesValue{{Timestamp: 1000, Value: 30.0}}},
			{Labels: []*Label{{Key: hostKey, Value: "h4"}}, Values: []*TimeSeriesValue{{Timestamp: 1000, Value: 20.0}}},
		}

		// Default order is value descending: h2, h3, h4, h1. Skipping one leaves h3, h4.
		result := ApplySeriesLimit(series, nil, 2, 1)

		require.Len(t, result, 2)
		assert.Equal(t, "h3", result[0].Labels[0].Value)
		assert.Equal(t, "h4", result[1].Labels[0].Value)

		assert.Empty(t, ApplySeriesLimit(series, nil, 2, 4))
	})
}

func TestApplySeriesLimitRanksHeatmapSeriesByBucketTotals(t *testing.T) {
	// A reshaped heatmap point leaves Value at zero and holds one count per
	// bucket in Values, so ranking has to sum the buckets to see any difference.
	series := []*TimeSeries{
		{
			Labels: []*Label{{
				Key:   telemetrytypes.TelemetryFieldKey{Name: "service.name"},
				Value: "quiet",
			}},
			Values: []*TimeSeriesValue{
				{Timestamp: 1000, Values: []float64{1, 2, 0}},
				{Timestamp: 1060, Values: []float64{0, 1, 0}},
			},
		},
		{
			Labels: []*Label{{
				Key:   telemetrytypes.TelemetryFieldKey{Name: "service.name"},
				Value: "busy",
			}},
			Values: []*TimeSeriesValue{
				{Timestamp: 1000, Values: []float64{40, 60, 5}},
				{Timestamp: 1060, Values: []float64{30, 70, 5}},
			},
		},
		{
			Labels: []*Label{{
				Key:   telemetrytypes.TelemetryFieldKey{Name: "service.name"},
				Value: "middling",
			}},
			Values: []*TimeSeriesValue{
				{Timestamp: 1000, Values: []float64{5, 5, 0}},
				{Timestamp: 1060, Values: []float64{4, 6, 0}},
			},
		},
	}

	result := ApplySeriesLimit(series, nil, 2, 0)

	require.Len(t, result, 2)
	assert.Equal(t, "busy", result[0].Labels[0].Value)
	assert.Equal(t, "middling", result[1].Labels[0].Value)
}

func TestCalculatePointValue(t *testing.T) {
	testCases := []struct {
		description   string
		point         *TimeSeriesValue
		expectedValue float64
	}{
		{
			description:   "a plain time series point ranks on its single value",
			point:         &TimeSeriesValue{Timestamp: 1000, Value: 7},
			expectedValue: 7,
		},
		{
			description:   "a heatmap point ranks on the total across its buckets",
			point:         &TimeSeriesValue{Timestamp: 1000, Values: []float64{1, 12, 14, 3}},
			expectedValue: 30,
		},
		{
			description:   "non-finite bucket counts are skipped",
			point:         &TimeSeriesValue{Timestamp: 1000, Values: []float64{2, math.NaN(), math.Inf(1), 3}},
			expectedValue: 5,
		},
		{
			description:   "an empty bucket list falls back to the single value",
			point:         &TimeSeriesValue{Timestamp: 1000, Value: 4, Values: []float64{}},
			expectedValue: 4,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.description, func(t *testing.T) {
			assert.Equal(t, testCase.expectedValue, calculatePointValue(testCase.point))
		})
	}
}

func TestQueryBuilderQuery_OrderAndLimitSeries_MultiAggregation(t *testing.T) {
	serviceKey := telemetrytypes.TelemetryFieldKey{Name: "service.name"}
	series := func(service string, value float64) *TimeSeries {
		return &TimeSeries{
			Labels: []*Label{{Key: serviceKey, Value: service}},
			Values: []*TimeSeriesValue{{Timestamp: 1000, Value: value}},
		}
	}

	testCases := []struct {
		name      string
		direction OrderDirection
		want0     []string
		want1     []string
	}{
		{
			name:      "SecondResult_Desc_MissingGroupSortedLast",
			direction: OrderDirectionDesc,
			want0:     []string{"checkout", "auth", "orphan"},
			want1:     []string{"checkout", "auth"},
		},
		{
			name:      "SecondResult_Asc_MissingGroupSortedLast",
			direction: OrderDirectionAsc,
			want0:     []string{"auth", "checkout", "orphan"},
			want1:     []string{"auth", "checkout"},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			buckets := []*AggregationBucket{
				{Index: 0, Series: []*TimeSeries{series("orphan", 100), series("auth", 50), series("checkout", 10)}},
				{Index: 1, Series: []*TimeSeries{series("auth", 5), series("checkout", 20)}},
			}
			query := QueryBuilderQuery[LogAggregation]{
				Aggregations: []LogAggregation{{Expression: "count()"}, {Expression: "max(size)"}},
				GroupBy:      []GroupByKey{{TelemetryFieldKey: serviceKey}},
				Order: []OrderBy{{
					Key:       OrderByKey{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: "__result_1"}},
					Direction: testCase.direction,
				}},
			}

			query.OrderAndLimitSeries(buckets, 0)

			require.Len(t, buckets[0].Series, len(testCase.want0))
			for i, want := range testCase.want0 {
				assert.Equal(t, want, buckets[0].Series[i].Labels[0].Value)
			}
			require.Len(t, buckets[1].Series, len(testCase.want1))
			for i, want := range testCase.want1 {
				assert.Equal(t, want, buckets[1].Series[i].Labels[0].Value)
			}
		})
	}

	t.Run("EmptyBuckets_NoOp", func(t *testing.T) {
		query := QueryBuilderQuery[LogAggregation]{
			Aggregations: []LogAggregation{{Expression: "count()"}},
			Order:        []OrderBy{{Key: OrderByKey{TelemetryFieldKey: telemetrytypes.TelemetryFieldKey{Name: "__result_0"}}, Direction: OrderDirectionAsc}},
		}
		require.NotPanics(t, func() {
			query.OrderAndLimitSeries(nil, 0)
		})
	})
}
