package querybuildertypesv5

import (
	"math"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

func TestTimeSeriesDataBinaryRoundTrip(t *testing.T) {
	upperBound := 10.0
	data := &TimeSeriesData{
		QueryName: "A",
		Aggregations: []*AggregationBucket{
			{
				Index: 0,
				Alias: "__result_0",
				Meta:  AggregationMeta{Unit: "ms"},
				Series: []*TimeSeries{
					{
						Labels: []*Label{
							{Key: telemetrytypes.TelemetryFieldKey{Name: "service.name"}, Value: "api"},
							{Key: telemetrytypes.TelemetryFieldKey{Name: "code"}, Value: 200.0},
						},
						Values: []*TimeSeriesValue{
							{Timestamp: 1_700_000_060_000, Value: 1.0 / 3, Partial: true},
							{Timestamp: 1_700_000_120_000, Value: -1e300},
							{Timestamp: 1_700_000_000_000, Value: math.SmallestNonzeroFloat64},
						},
					},
					{Values: []*TimeSeriesValue{}},
				},
			},
			{
				Index:  2,
				Series: []*TimeSeries{{Values: []*TimeSeriesValue{{Timestamp: 1, Values: []float64{0, 3, upperBound}}, {Timestamp: 2, Values: []float64{}}}}},
			},
		},
	}

	encoded, err := data.MarshalBinary()
	require.NoError(t, err)
	var decoded TimeSeriesData
	require.NoError(t, decoded.UnmarshalBinary(encoded))
	assert.Equal(t, data, &decoded)

	for length := range encoded {
		var truncated TimeSeriesData
		assert.Error(t, truncated.UnmarshalBinary(encoded[:length]), "%d of %d bytes", length, len(encoded))
	}
}
