package querybuildertypesv5

import (
	"encoding/json"
	"maps"
	"math"
	"reflect"
	"slices"
	"strconv"
	"time"
	"unicode/utf8"

	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"golang.org/x/sync/errgroup"
)

// The appenders below write a whole query range response into one buffer. A
// MarshalJSON per row or point makes encoding/json re-validate and copy the
// bytes once per nesting level, which dominated the latency of large responses.
// Their output must stay byte-identical to encoding/json over sanitizeValue.

const (
	hexDigits           = "0123456789abcdef"
	estimatedRowBytes   = 1024
	estimatedPointBytes = 48
	minPointsPerEncoder = 4096
	maxSeriesEncoders   = 4
)

func appendResult(dst []byte, result any) ([]byte, error) {
	switch typed := result.(type) {
	case *TimeSeriesData:
		if typed != nil {
			return typed.appendJSON(dst)
		}
	case *RawData:
		if typed != nil {
			return typed.appendJSON(dst)
		}
	case *ScalarData:
		if typed != nil {
			return typed.appendJSON(dst)
		}
	}
	return appendMarshaled(dst, result)
}

func (q *QueryRangeResponse) appendJSON(dst []byte) ([]byte, error) {
	dst = append(dst, `{"type":`...)
	dst, err := appendMarshaled(dst, q.Type)
	if err != nil {
		return nil, err
	}

	dst = append(dst, `,"meta":`...)
	if dst, err = appendMarshaled(dst, q.Meta); err != nil {
		return nil, err
	}

	if q.Warning != nil {
		dst = append(dst, `,"warning":`...)
		if dst, err = appendMarshaled(dst, q.Warning); err != nil {
			return nil, err
		}
	}

	dst = append(dst, `,"data":{"results":`...)
	if dst, err = appendArray(dst, q.Data.Results, appendResult); err != nil {
		return nil, err
	}
	return append(dst, '}', '}'), nil
}

func (q *QueryRangeResponse) estimatedJSONSize() int {
	size := 512
	for _, result := range q.Data.Results {
		switch typed := result.(type) {
		case *RawData:
			if typed != nil {
				size += len(typed.Rows) * estimatedRowBytes
			}
		case *TimeSeriesData:
			if typed == nil {
				continue
			}
			for _, bucket := range typed.Aggregations {
				if bucket == nil {
					continue
				}
				for _, series := range bucket.Series {
					if series != nil {
						size += len(series.Values) * estimatedPointBytes
					}
				}
			}
		}
	}
	return size
}

func (t *TimeSeriesData) appendJSON(dst []byte) ([]byte, error) {
	dst = append(dst, `{"queryName":`...)
	dst = appendString(dst, t.QueryName)
	dst = append(dst, `,"aggregations":`...)
	dst, err := appendArray(dst, t.Aggregations, appendAggregationBucket)
	if err != nil {
		return nil, err
	}
	return append(dst, '}'), nil
}

func appendAggregationBucket(dst []byte, bucket *AggregationBucket) ([]byte, error) {
	if bucket == nil {
		return append(dst, "null"...), nil
	}

	dst = append(dst, `{"index":`...)
	dst = strconv.AppendInt(dst, int64(bucket.Index), 10)
	dst = append(dst, `,"alias":`...)
	dst = appendString(dst, bucket.Alias)
	dst = append(dst, `,"meta":`...)
	dst, err := appendMarshaled(dst, bucket.Meta)
	if err != nil {
		return nil, err
	}

	dst = append(dst, `,"series":`...)
	if dst, err = appendSeries(dst, bucket.Series); err != nil {
		return nil, err
	}

	for _, optional := range []struct {
		field  string
		series []*TimeSeries
	}{
		{`,"predictedSeries":`, bucket.PredictedSeries},
		{`,"upperBoundSeries":`, bucket.UpperBoundSeries},
		{`,"lowerBoundSeries":`, bucket.LowerBoundSeries},
		{`,"anomalyScores":`, bucket.AnomalyScores},
	} {
		if len(optional.series) == 0 {
			continue
		}
		dst = append(dst, optional.field...)
		if dst, err = appendSeries(dst, optional.series); err != nil {
			return nil, err
		}
	}
	return append(dst, '}'), nil
}

// appendSeries encodes large sets of series on several goroutines.
func appendSeries(dst []byte, series []*TimeSeries) ([]byte, error) {
	chunks := splitSeriesByPoints(series, minPointsPerEncoder, maxSeriesEncoders)
	if len(chunks) < 2 {
		return appendArray(dst, series, appendTimeSeries)
	}

	encoded := make([][]byte, len(chunks))
	var group errgroup.Group
	for i, chunk := range chunks {
		group.Go(func() error {
			var err error
			encoded[i], err = appendSlice(make([]byte, 0, countPoints(chunk)*estimatedPointBytes), chunk, appendTimeSeries)
			return err
		})
	}
	if err := group.Wait(); err != nil {
		return nil, err
	}

	dst = append(dst, '[')
	for i, chunk := range encoded {
		if i > 0 {
			dst = append(dst, ',')
		}
		dst = append(dst, chunk[1:len(chunk)-1]...)
	}
	return append(dst, ']'), nil
}

// splitSeriesByPoints cuts series into at most maxChunks consecutive parts with
// about as many points each, and no more parts than minPoints allows.
func splitSeriesByPoints(series []*TimeSeries, minPoints int, maxChunks int) [][]*TimeSeries {
	total := countPoints(series)
	count := min(maxChunks, len(series), total/minPoints)
	if count < 2 {
		return [][]*TimeSeries{series}
	}

	chunks := make([][]*TimeSeries, 0, count)
	start, points := 0, 0
	for i := range series {
		points += countPoints(series[i : i+1])
		if len(chunks) < count-1 && points >= total*(len(chunks)+1)/count {
			chunks = append(chunks, series[start:i+1])
			start = i + 1
		}
	}
	if start < len(series) {
		chunks = append(chunks, series[start:])
	}
	return chunks
}

func countPoints(series []*TimeSeries) int {
	points := 0
	for _, one := range series {
		if one != nil {
			points += len(one.Values)
		}
	}
	return points
}

func appendTimeSeries(dst []byte, series *TimeSeries) ([]byte, error) {
	if series == nil {
		return append(dst, "null"...), nil
	}

	dst = append(dst, '{')
	var err error
	if len(series.Labels) > 0 {
		dst = append(dst, `"labels":`...)
		if dst, err = appendSlice(dst, series.Labels, appendLabel); err != nil {
			return nil, err
		}
		dst = append(dst, ',')
	}

	dst = append(dst, `"values":`...)
	if dst, err = appendArray(dst, series.Values, appendTimeSeriesValue); err != nil {
		return nil, err
	}
	return append(dst, '}'), nil
}

func appendLabel(dst []byte, label *Label) ([]byte, error) {
	if label == nil {
		return append(dst, "null"...), nil
	}

	dst = append(dst, `{"key":`...)
	dst = appendFieldKey(dst, &label.Key)
	dst = append(dst, `,"value":`...)
	if value, ok := label.Value.(string); ok {
		return append(appendString(dst, value), '}'), nil
	}

	// unlike other values, a numeric label is not rounded
	dst, err := appendMarshaled(dst, label.Value)
	if err != nil {
		return nil, err
	}
	return append(dst, '}'), nil
}

func appendFieldKey(dst []byte, key *telemetrytypes.TelemetryFieldKey) []byte {
	dst = append(dst, `{"name":`...)
	dst = appendString(dst, key.Name)
	if key.Description != "" {
		dst = append(dst, `,"description":`...)
		dst = appendString(dst, key.Description)
	}
	if key.Unit != "" {
		dst = append(dst, `,"unit":`...)
		dst = appendString(dst, key.Unit)
	}

	dst = append(dst, `,"signal":`...)
	dst = appendString(dst, key.Signal.StringValue())
	dst = append(dst, `,"fieldContext":`...)
	dst = appendString(dst, key.FieldContext.StringValue())
	dst = append(dst, `,"fieldDataType":`...)
	dst = appendString(dst, key.FieldDataType.StringValue())
	return append(dst, '}')
}

func appendTimeSeriesValue(dst []byte, value *TimeSeriesValue) ([]byte, error) {
	if value == nil {
		return append(dst, "null"...), nil
	}

	dst = append(dst, `{"timestamp":`...)
	dst = strconv.AppendInt(dst, value.Timestamp, 10)
	if value.Partial {
		dst = append(dst, `,"partial":true`...)
	}

	// a heatmap point's counts are spread across Values, so there is no one
	// number Value could carry
	if value.Values == nil {
		dst = append(dst, `,"value":`...)
		dst = appendFloat(dst, value.Value, 64)
		return append(dst, '}'), nil
	}

	dst = append(dst, `,"values":[`...)
	for i, count := range value.Values {
		if i > 0 {
			dst = append(dst, ',')
		}
		dst = appendFloat(dst, count, 64)
	}
	return append(dst, ']', '}'), nil
}

func (r *RawData) appendJSON(dst []byte) ([]byte, error) {
	dst = append(dst, `{"queryName":`...)
	dst = appendString(dst, r.QueryName)
	dst = append(dst, `,"nextCursor":`...)
	dst = appendString(dst, r.NextCursor)
	dst = append(dst, `,"rows":`...)
	dst, err := appendArray(dst, r.Rows, appendRawRow)
	if err != nil {
		return nil, err
	}
	return append(dst, '}'), nil
}

func appendRawRow(dst []byte, row *RawRow) ([]byte, error) {
	if row == nil {
		return append(dst, "null"...), nil
	}

	dst = append(dst, `{"data":`...)
	dst, err := appendMap(dst, row.Data, appendValue)
	if err != nil {
		return nil, err
	}

	if !row.Timestamp.IsZero() {
		dst = append(dst, `,"timestamp":`...)
		if dst, err = appendTime(dst, row.Timestamp); err != nil {
			return nil, err
		}
	}
	return append(dst, '}'), nil
}

func (s *ScalarData) appendJSON(dst []byte) ([]byte, error) {
	dst = append(dst, `{"queryName":`...)
	dst = appendString(dst, s.QueryName)
	dst = append(dst, `,"columns":`...)
	dst, err := appendMarshaled(dst, s.Columns)
	if err != nil {
		return nil, err
	}

	dst = append(dst, `,"data":[`...)
	for i, row := range s.Data {
		if i > 0 {
			dst = append(dst, ',')
		}
		if dst, err = appendSlice(dst, row, appendValue); err != nil {
			return nil, err
		}
	}
	return append(dst, ']', '}'), nil
}

// appendValue writes the JSON of sanitizeValue(value). The types ClickHouse
// scans into have a case each; any other type takes the reflective path.
func appendValue(dst []byte, value any) ([]byte, error) {
	switch typed := value.(type) {
	case nil:
		return append(dst, "null"...), nil
	case string:
		return appendString(dst, typed), nil
	case bool:
		return strconv.AppendBool(dst, typed), nil
	case float64:
		return appendFloat(dst, typed, 64), nil
	case float32:
		return appendFloat(dst, float64(typed), 32), nil
	case int:
		return strconv.AppendInt(dst, int64(typed), 10), nil
	case int8:
		return strconv.AppendInt(dst, int64(typed), 10), nil
	case int16:
		return strconv.AppendInt(dst, int64(typed), 10), nil
	case int32:
		return strconv.AppendInt(dst, int64(typed), 10), nil
	case int64:
		return strconv.AppendInt(dst, typed, 10), nil
	case uint8:
		return strconv.AppendUint(dst, uint64(typed), 10), nil
	case uint16:
		return strconv.AppendUint(dst, uint64(typed), 10), nil
	case uint32:
		return strconv.AppendUint(dst, uint64(typed), 10), nil
	case uint64:
		return strconv.AppendUint(dst, typed, 10), nil
	case time.Time:
		return appendTime(dst, typed)
	case map[string]any:
		return appendMap(dst, typed, appendValue)
	case map[string]string:
		return appendMap(dst, typed, appendStringValue)
	case map[string]float64:
		return appendMap(dst, typed, func(dst []byte, value float64) ([]byte, error) { return appendFloat(dst, value, 64), nil })
	case map[string]bool:
		return appendMap(dst, typed, func(dst []byte, value bool) ([]byte, error) { return strconv.AppendBool(dst, value), nil })
	case []any:
		return appendSlice(dst, typed, appendValue)
	case []string:
		return appendSlice(dst, typed, appendStringValue)
	default:
		return appendMarshaled(dst, sanitizeValue(value))
	}
}

func appendStringValue(dst []byte, value string) ([]byte, error) {
	return appendString(dst, value), nil
}

// appendMap writes the keys in the order encoding/json does. A nil map is an
// empty object, as sanitizeValue makes it.
func appendMap[V any](dst []byte, values map[string]V, appendElement func([]byte, V) ([]byte, error)) ([]byte, error) {
	var err error
	dst = append(dst, '{')
	for i, key := range slices.Sorted(maps.Keys(values)) {
		if i > 0 {
			dst = append(dst, ',')
		}
		dst = appendString(dst, key)
		dst = append(dst, ':')
		if dst, err = appendElement(dst, values[key]); err != nil {
			return nil, err
		}
	}
	return append(dst, '}'), nil
}

// appendArray writes a nil slice as null, as encoding/json does.
func appendArray[E any](dst []byte, elements []E, appendElement func([]byte, E) ([]byte, error)) ([]byte, error) {
	if elements == nil {
		return append(dst, "null"...), nil
	}
	return appendSlice(dst, elements, appendElement)
}

// appendSlice writes a nil slice as an empty array, as sanitizeValue makes it.
func appendSlice[E any](dst []byte, elements []E, appendElement func([]byte, E) ([]byte, error)) ([]byte, error) {
	var err error
	dst = append(dst, '[')
	for i, element := range elements {
		if i > 0 {
			dst = append(dst, ',')
		}
		if dst, err = appendElement(dst, element); err != nil {
			return nil, err
		}
	}
	return append(dst, ']'), nil
}

func appendMarshaled(dst []byte, value any) ([]byte, error) {
	if value == nil {
		return append(dst, "null"...), nil
	}

	encoded, err := json.Marshal(value)
	if err != nil {
		return nil, err
	}
	return append(dst, encoded...), nil
}

func appendTime(dst []byte, value time.Time) ([]byte, error) {
	// years outside [0, 9999] are an error only time.Time reports
	if year := value.Year(); year < 0 || year > 9999 {
		return appendMarshaled(dst, value)
	}

	dst = append(dst, '"')
	dst = value.AppendFormat(dst, time.RFC3339Nano)
	return append(dst, '"'), nil
}

// appendFloat rounds the value for display and formats it like encoding/json,
// except that NaN and infinities become strings.
func appendFloat(dst []byte, value float64, bitSize int) []byte {
	switch {
	case math.IsNaN(value):
		return append(dst, `"NaN"`...)
	case math.IsInf(value, 1):
		return append(dst, `"Inf"`...)
	case math.IsInf(value, -1):
		return append(dst, `"-Inf"`...)
	}

	rounded := roundToNonZeroDecimals(value, 3)
	if bitSize == 32 {
		rounded = float64(float32(rounded))
	}

	if bitSize == 64 && rounded == math.Trunc(rounded) && math.Abs(rounded) < 1<<53 && (rounded != 0 || !math.Signbit(rounded)) {
		return strconv.AppendInt(dst, int64(rounded), 10)
	}

	format := byte('f')
	if abs := math.Abs(rounded); abs != 0 {
		if bitSize == 64 && (abs < 1e-6 || abs >= 1e21) || bitSize == 32 && (float32(abs) < 1e-6 || float32(abs) >= 1e21) {
			format = 'e'
		}
	}
	dst = strconv.AppendFloat(dst, rounded, format, -1, bitSize)

	if format == 'e' {
		// encoding/json writes e-09 as e-9
		if n := len(dst); n >= 4 && dst[n-4] == 'e' && (dst[n-3] == '-' || dst[n-3] == '+') && dst[n-2] == '0' {
			dst[n-2] = dst[n-1]
			dst = dst[:n-1]
		}
	}
	return dst
}

// appendString quotes like encoding/json with HTML escaping on.
func appendString(dst []byte, value string) []byte {
	dst = append(dst, '"')
	start := 0
	for i := 0; i < len(value); {
		if char := value[i]; char < utf8.RuneSelf {
			if char >= ' ' && char != '"' && char != '\\' && char != '<' && char != '>' && char != '&' {
				i++
				continue
			}
			dst = append(dst, value[start:i]...)
			switch char {
			case '\\', '"':
				dst = append(dst, '\\', char)
			case '\b':
				dst = append(dst, '\\', 'b')
			case '\f':
				dst = append(dst, '\\', 'f')
			case '\n':
				dst = append(dst, '\\', 'n')
			case '\r':
				dst = append(dst, '\\', 'r')
			case '\t':
				dst = append(dst, '\\', 't')
			default:
				dst = append(dst, '\\', 'u', '0', '0', hexDigits[char>>4], hexDigits[char&0xF])
			}
			i++
			start = i
			continue
		}

		char, size := utf8.DecodeRuneInString(value[i:])
		if char == utf8.RuneError && size == 1 {
			dst = append(dst, value[start:i]...)
			dst = append(dst, "\ufffd"...)
			i += size
			start = i
			continue
		}
		// valid JSON, but JavaScript string literals reject them unescaped
		if char == '\u2028' || char == '\u2029' {
			dst = append(dst, value[start:i]...)
			dst = append(dst, `\u202`...)
			dst = append(dst, hexDigits[char&0xF])
			i += size
			start = i
			continue
		}
		i += size
	}
	dst = append(dst, value[start:]...)
	return append(dst, '"')
}

// sanitizeValue makes a value encodable: NaN and infinities become strings and
// other floats are rounded for display, at any depth.
func sanitizeValue(v any) any {
	if v == nil {
		return nil
	}

	if f, ok := v.(float64); ok {
		if math.IsNaN(f) {
			return "NaN"
		} else if math.IsInf(f, 1) {
			return "Inf"
		} else if math.IsInf(f, -1) {
			return "-Inf"
		}
		return roundToNonZeroDecimals(f, 3)
	}

	if f, ok := v.(float32); ok {
		f64 := float64(f)
		if math.IsNaN(f64) {
			return "NaN"
		} else if math.IsInf(f64, 1) {
			return "Inf"
		} else if math.IsInf(f64, -1) {
			return "-Inf"
		}
		return float32(roundToNonZeroDecimals(f64, 3)) // ADD ROUNDING HERE
	}

	rv := reflect.ValueOf(v)
	switch rv.Kind() {
	case reflect.Slice:
		result := make([]any, rv.Len())
		for i := 0; i < rv.Len(); i++ {
			result[i] = sanitizeValue(rv.Index(i).Interface())
		}
		return result
	case reflect.Map:
		result := make(map[string]any)
		for _, key := range rv.MapKeys() {
			keyStr := key.String()
			result[keyStr] = sanitizeValue(rv.MapIndex(key).Interface())
		}
		return result
	case reflect.Pointer:
		if rv.IsNil() {
			return nil
		}
		return sanitizeValue(rv.Elem().Interface())
	case reflect.Struct:
		return v
	default:
		return v
	}
}
