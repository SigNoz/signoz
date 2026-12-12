package metricstelemetryschema

import (
	"testing"

	"github.com/SigNoz/signoz/pkg/types/metrictypes"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestAggregationQueryForHistogramCountWithParams(t *testing.T) {
	testCases := []struct {
		name        string
		operator    string
		expected    string
		notExpected string
	}{
		{
			name:     "LessThanOrEqual_AboveLargestFiniteBucketReturnsTotal",
			operator: "<=",
			expected: "if(80000.000000 > maxIf(toFloat64(le), isFinite(toFloat64(le))), argMax(value, toFloat64(le)),",
		},
		{
			name:        "GreaterThan_PreservesInterpolation",
			operator:    ">",
			notExpected: "isFinite(toFloat64(le))",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			query, err := AggregationQueryForHistogramCountWithParams(&metrictypes.ComparisonSpaceAggregationParam{
				Operater:  testCase.operator,
				Threshold: 80000,
			})
			require.NoError(t, err)
			if testCase.expected != "" {
				assert.Contains(t, query, testCase.expected)
			}
			if testCase.notExpected != "" {
				assert.NotContains(t, query, testCase.notExpected)
			}
		})
	}
}
