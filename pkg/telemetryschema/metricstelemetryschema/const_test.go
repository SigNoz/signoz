package metricstelemetryschema

import (
	"fmt"
	"strings"
	"testing"

	"github.com/SigNoz/signoz/pkg/types/metrictypes"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestAggregationQueryForHistogramCountWithParams(t *testing.T) {
	testCases := []struct {
		name     string
		operator string
		expected string
	}{
		{
			name:     "LessThanOrEqual_AboveLargestFiniteBucketReturnsTotal",
			operator: "<=",
			expected: "if(80000.000000 > maxIf(toFloat64(le), isFinite(toFloat64(le))), argMax(value, toFloat64(le)),",
		},
		{
			name:     "GreaterThan_AboveLargestFiniteBucketReturnsZero",
			operator: ">",
			expected: "argMax(value, toFloat64(le)) - (if(80000.000000 > maxIf(toFloat64(le), isFinite(toFloat64(le))), argMax(value, toFloat64(le)),",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			query, err := AggregationQueryForHistogramCountWithParams(&metrictypes.ComparisonSpaceAggregationParam{
				Operater:  testCase.operator,
				Threshold: 80000,
			})
			require.NoError(t, err)
			assert.Contains(t, query, testCase.expected)
		})
	}
}

func TestAggregationQueryForHistogramCountWithParams_ComparisonsAreComplementary(t *testing.T) {
	atOrBelowQuery, err := AggregationQueryForHistogramCountWithParams(&metrictypes.ComparisonSpaceAggregationParam{Operater: "<=", Threshold: 7500})
	require.NoError(t, err)
	aboveQuery, err := AggregationQueryForHistogramCountWithParams(&metrictypes.ComparisonSpaceAggregationParam{Operater: ">", Threshold: 7500})
	require.NoError(t, err)

	expectedAboveQuery := fmt.Sprintf("argMax(value, toFloat64(le)) - (%s) AS value", strings.TrimSuffix(atOrBelowQuery, " AS value"))
	assert.Equal(t, expectedAboveQuery, aboveQuery)
}
