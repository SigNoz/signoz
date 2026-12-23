package querybuildertypesv5

import (
	"encoding/json"
	"math"
	"math/rand/v2"
	"reflect"
	"slices"
	"strconv"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

var awkwardStrings = []string{
	"", "plain", `quote " and \ slash`, "<script>&amp;</script>", "\x00\x01\x1f\x7f", "\b\f\n\r\t",
	"caf\u00e9 \u65e5\u672c \U0001F600", "line\u2028para\u2029", "bad\xffutf8\xc3(", "\xe2\x80", `{"nested":"json"}`,
}

func randomFloat(rng *rand.Rand) float64 {
	switch rng.IntN(8) {
	case 0:
		return []float64{0, math.Copysign(0, -1), math.NaN(), math.Inf(1), math.Inf(-1), math.MaxFloat64, math.SmallestNonzeroFloat64, 1e21, 1e-6, 1 << 53, 1<<53 + 2}[rng.IntN(11)]
	case 1:
		return float64(rng.IntN(100000))
	case 2:
		return math.Float64frombits(rng.Uint64())
	case 3:
		return rng.Float64() * math.Pow(10, -float64(rng.IntN(12)))
	default:
		return (rng.Float64() - 0.5) * math.Pow(10, float64(rng.IntN(24)))
	}
}

func randomValue(rng *rand.Rand, depth int) any {
	kinds := 24
	if depth == 0 {
		kinds = 15
	}
	switch rng.IntN(kinds) {
	case 0:
		return nil
	case 1, 2:
		return awkwardStrings[rng.IntN(len(awkwardStrings))]
	case 3, 4:
		return randomFloat(rng)
	case 5:
		return float32(randomFloat(rng))
	case 6:
		return rng.IntN(2) == 0
	case 7:
		return int64(rng.Uint64())
	case 8:
		return rng.Uint64()
	case 9:
		return int8(rng.IntN(256) - 128)
	case 10:
		return uint16(rng.IntN(65536))
	case 11:
		return time.Unix(rng.Int64N(4e9), rng.Int64N(1e9)).In(time.FixedZone("", rng.IntN(20)*1800-18000))
	case 12:
		value := randomFloat(rng)
		return &value
	case 13:
		return (*string)(nil)
	case 14:
		return json.Number("12.50")
	case 15, 16:
		values := map[string]any{}
		for range rng.IntN(5) {
			values[awkwardStrings[rng.IntN(len(awkwardStrings))]] = randomValue(rng, depth-1)
		}
		return values
	case 17:
		return map[string]string{"b": awkwardStrings[rng.IntN(len(awkwardStrings))], "a": "<"}
	case 18:
		return map[string]float64{"b": randomFloat(rng), "a": randomFloat(rng)}
	case 19:
		return map[string]bool{"b": true, "a": false}
	case 20:
		values := make([]any, rng.IntN(4))
		for i := range values {
			values[i] = randomValue(rng, depth-1)
		}
		return values
	case 21:
		return [][]string{nil, {}, {"a", "b"}}[rng.IntN(3)]
	case 22:
		return []float64{randomFloat(rng), randomFloat(rng)}
	default:
		return []any{map[string]string(nil), map[string]any(nil), []any(nil), []byte("ab"), struct {
			A float64 `json:"a"`
		}{1.23456}}[rng.IntN(5)]
	}
}

func TestAppendValueMatchesEncodingJSON(t *testing.T) {
	rng := rand.New(rand.NewPCG(7, 11))
	for range 200_000 {
		value := randomValue(rng, 3)

		expected, err := json.Marshal(sanitizeValue(value))
		require.NoError(t, err)
		actual, err := appendValue(nil, value)
		require.NoError(t, err)

		if string(expected) != string(actual) {
			require.Equal(t, string(expected), string(actual), "%#v", value)
		}
	}
}

func TestAppendLabelMatchesEncodingJSON(t *testing.T) {
	full := telemetrytypes.TelemetryFieldKey{
		Name:          "http.route",
		Description:   "The matched <route>",
		Unit:          "By",
		Signal:        telemetrytypes.SignalTraces,
		FieldContext:  telemetrytypes.FieldContextAttribute,
		FieldDataType: telemetrytypes.FieldDataTypeString,
	}

	labels := []*Label{
		nil,
		{},
		{Key: full, Value: "/users"},
		{Key: full, Value: 3.14159265},
		{Key: full, Value: uint64(18446744073709551615)},
		{Key: full, Value: true},
	}
	for _, awkward := range awkwardStrings {
		labels = append(labels, &Label{Key: telemetrytypes.TelemetryFieldKey{Name: awkward, Unit: awkward}, Value: awkward})
	}

	for _, label := range labels {
		expected, err := json.Marshal(label)
		require.NoError(t, err)
		actual, err := appendLabel(nil, label)
		require.NoError(t, err)
		assert.Equal(t, string(expected), string(actual))
	}

	fieldType := reflect.TypeFor[telemetrytypes.TelemetryFieldKey]()
	for i := range fieldType.NumField() {
		if fieldType.Field(i).Tag.Get("json") != "-" {
			assert.False(t, reflect.ValueOf(full).Field(i).IsZero(), "set %s above and write it in appendFieldKey", fieldType.Field(i).Name)
		}
	}
}

func TestQueryRangeResponseMarshalJSONShape(t *testing.T) {
	timestamp := time.Date(2026, 1, 2, 3, 4, 5, 600, time.UTC)
	point := &TimeSeriesValue{Timestamp: 1, Value: 1.23456, Partial: true}
	label := &Label{Key: telemetrytypes.TelemetryFieldKey{Name: "service.name"}, Value: "a<b"}
	labelJSON, err := json.Marshal([]*Label{label})
	require.NoError(t, err)

	testCases := []struct {
		name     string
		result   any
		expected string
	}{
		{"NilResult", nil, `null`},
		{"TypedNilResult", (*RawData)(nil), `null`},
		{"RawNilRows", &RawData{QueryName: "A"}, `{"queryName":"A","nextCursor":"","rows":null}`},
		{"Raw", &RawData{QueryName: "A", NextCursor: "c", Rows: []*RawRow{nil, {}, {Timestamp: timestamp, Data: map[string]any{"b": 1.23456, "a": nil}}}},
			`{"queryName":"A","nextCursor":"c","rows":[null,{"data":{}},{"data":{"a":null,"b":1.235},"timestamp":"2026-01-02T03:04:05.0000006Z"}]}`},
		{"ScalarNil", &ScalarData{QueryName: "A"}, `{"queryName":"A","columns":null,"data":[]}`},
		{"Scalar", &ScalarData{QueryName: "A", Columns: []*ColumnDescriptor{}, Data: [][]any{nil, {"x", math.NaN()}}},
			`{"queryName":"A","columns":[],"data":[[],["x","NaN"]]}`},
		{"TimeSeriesNil", &TimeSeriesData{QueryName: "A"}, `{"queryName":"A","aggregations":null}`},
		{"TimeSeries", &TimeSeriesData{QueryName: "A", Aggregations: []*AggregationBucket{nil, {Index: 1, Alias: "x", Meta: AggregationMeta{Unit: "ms"}, Series: []*TimeSeries{
			nil, {}, {Labels: []*Label{label}, Values: []*TimeSeriesValue{nil, point, {Values: []float64{}}, {Values: []float64{1, 2.5}}}},
		}, AnomalyScores: []*TimeSeries{{Values: []*TimeSeriesValue{}}}}}},
			`{"queryName":"A","aggregations":[null,{"index":1,"alias":"x","meta":{"unit":"ms"},"series":[null,{"values":null},{"labels":` + string(labelJSON) +
				`,"values":[null,{"timestamp":1,"partial":true,"value":1.235},{"timestamp":0,"values":[]},{"timestamp":0,"values":[1,2.5]}]}],"anomalyScores":[{"values":[]}]}]}`},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			response := QueryRangeResponse{Type: RequestTypeRaw, Data: QueryData{Results: []any{testCase.result}}, Warning: &QueryWarnData{Message: "w"}}
			meta, err := json.Marshal(response.Meta)
			require.NoError(t, err)

			body, err := json.Marshal(response)
			require.NoError(t, err)
			assert.Equal(t, `{"type":"raw","meta":`+string(meta)+`,"warning":{"message":"w"},"data":{"results":[`+testCase.expected+`]}}`, string(body))
		})
	}
}

func TestAppendSeries(t *testing.T) {
	seriesOf := func(points ...int) []*TimeSeries {
		series := make([]*TimeSeries, len(points))
		for i, count := range points {
			if count < 0 {
				continue
			}
			series[i] = &TimeSeries{
				Labels: []*Label{{Key: telemetrytypes.TelemetryFieldKey{Name: "pod"}, Value: "pod-" + strconv.Itoa(i)}},
				Values: make([]*TimeSeriesValue, count),
			}
			for j := range series[i].Values {
				series[i].Values[j] = &TimeSeriesValue{Timestamp: int64(j) * 60000, Value: float64(i) + float64(j)/8}
			}
		}
		return series
	}

	testCases := []struct {
		name           string
		series         []*TimeSeries
		expectedChunks int
	}{
		{name: "NilSeries_OneChunk", series: nil, expectedChunks: 1},
		{name: "FewPoints_OneChunk", series: seriesOf(10, 20, 30), expectedChunks: 1},
		{name: "ManyPointsInOneSeries_OneChunk", series: seriesOf(4 * minPointsPerEncoder), expectedChunks: 1},
		{name: "TwoEncodersWorthOfPoints_TwoChunks", series: seriesOf(minPointsPerEncoder, minPointsPerEncoder), expectedChunks: 2},
		{name: "ManySeries_AllEncoders", series: seriesOf(slices.Repeat([]int{360}, 200)...), expectedChunks: maxSeriesEncoders},
		{name: "NilAndEmptySeries_AllEncoders", series: seriesOf(slices.Repeat([]int{-1, 0, 720}, 60)...), expectedChunks: maxSeriesEncoders},
		{name: "LargestSeriesFirst_SeriesNotCut", series: seriesOf(8*minPointsPerEncoder, 1, 1, 1), expectedChunks: 4},
		{name: "LargestSeriesLast_NothingLeftToSplit", series: seriesOf(1, 1, 1, 8*minPointsPerEncoder), expectedChunks: 1},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			chunks := splitSeriesByPoints(testCase.series, minPointsPerEncoder, maxSeriesEncoders)
			assert.Len(t, chunks, testCase.expectedChunks)
			assert.Equal(t, testCase.series, slices.Concat(chunks...))

			expected, err := appendArray([]byte("prefix"), testCase.series, appendTimeSeries)
			require.NoError(t, err)

			actual, err := appendSeries([]byte("prefix"), testCase.series)
			require.NoError(t, err)
			assert.Equal(t, string(expected), string(actual))
		})
	}
}

func TestAppendSeries_UnsupportedLabel(t *testing.T) {
	series := make([]*TimeSeries, 4)
	for i := range series {
		series[i] = &TimeSeries{Values: make([]*TimeSeriesValue, minPointsPerEncoder)}
	}
	series[2].Labels = []*Label{{Value: make(chan int)}}

	_, err := appendSeries(nil, series)
	require.Error(t, err)
}
