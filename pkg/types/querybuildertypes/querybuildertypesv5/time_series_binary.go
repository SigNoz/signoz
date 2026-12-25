package querybuildertypesv5

import (
	"encoding/binary"
	"encoding/json"
	"math"

	"github.com/SigNoz/signoz/pkg/errors"
)

const (
	timeSeriesValueIsPartial = 1 << iota
	timeSeriesValueHasValues
)

var errTruncatedTimeSeries = errors.NewInternalf(errors.CodeInternal, "the encoded time series is truncated")

// MarshalBinary encodes the data as its JSON without the series values, prefixed
// with its length, followed by the values of each series in order: their count,
// then per value the timestamp as a varint delta, the flags and the raw floats.
func (t *TimeSeriesData) MarshalBinary() ([]byte, error) {
	valueCount := 0
	header := &TimeSeriesData{QueryName: t.QueryName, Aggregations: make([]*AggregationBucket, len(t.Aggregations))}
	for i, bucket := range t.Aggregations {
		header.Aggregations[i] = &AggregationBucket{
			Index:  bucket.Index,
			Alias:  bucket.Alias,
			Meta:   bucket.Meta,
			Series: make([]*TimeSeries, len(bucket.Series)),
		}
		for j, series := range bucket.Series {
			header.Aggregations[i].Series[j] = &TimeSeries{Labels: series.Labels}
			valueCount += len(series.Values)
		}
	}
	encodedHeader, err := json.Marshal(header)
	if err != nil {
		return nil, err
	}

	buf := make([]byte, 0, binary.MaxVarintLen64+len(encodedHeader)+valueCount*14)
	buf = binary.AppendUvarint(buf, uint64(len(encodedHeader)))
	buf = append(buf, encodedHeader...)
	for _, bucket := range t.Aggregations {
		for _, series := range bucket.Series {
			buf = appendBinaryValues(buf, series.Values)
		}
	}
	return buf, nil
}

func (t *TimeSeriesData) UnmarshalBinary(data []byte) error {
	headerLen, n := binary.Uvarint(data)
	if n <= 0 || headerLen > uint64(len(data)-n) {
		return errTruncatedTimeSeries
	}
	data = data[n:]
	if err := json.Unmarshal(data[:headerLen], t); err != nil {
		return err
	}
	data = data[headerLen:]

	for _, bucket := range t.Aggregations {
		for _, series := range bucket.Series {
			var err error
			if series.Values, data, err = readBinaryValues(data); err != nil {
				return err
			}
		}
	}
	return nil
}

func appendBinaryValues(buf []byte, values []*TimeSeriesValue) []byte {
	buf = binary.AppendUvarint(buf, uint64(len(values)))
	previous := int64(0)
	for _, value := range values {
		var flags byte
		if value.Partial {
			flags |= timeSeriesValueIsPartial
		}
		if value.Values != nil {
			flags |= timeSeriesValueHasValues
		}

		buf = binary.AppendVarint(buf, value.Timestamp-previous)
		buf = append(buf, flags)
		buf = binary.LittleEndian.AppendUint64(buf, math.Float64bits(value.Value))
		if value.Values != nil {
			buf = binary.AppendUvarint(buf, uint64(len(value.Values)))
			for _, v := range value.Values {
				buf = binary.LittleEndian.AppendUint64(buf, math.Float64bits(v))
			}
		}
		previous = value.Timestamp
	}
	return buf
}

func readBinaryValues(data []byte) ([]*TimeSeriesValue, []byte, error) {
	// each value takes at least ten bytes, which bounds a corrupt count
	const minValueSize = 10
	count, n := binary.Uvarint(data)
	if n <= 0 || count > uint64(len(data)-n)/minValueSize {
		return nil, nil, errTruncatedTimeSeries
	}
	data = data[n:]

	values := make([]TimeSeriesValue, count)
	pointers := make([]*TimeSeriesValue, count)
	previous := int64(0)
	for i := range values {
		delta, n := binary.Varint(data)
		if n <= 0 || len(data) < n+9 {
			return nil, nil, errTruncatedTimeSeries
		}
		flags := data[n]
		previous += delta
		values[i] = TimeSeriesValue{
			Timestamp: previous,
			Value:     math.Float64frombits(binary.LittleEndian.Uint64(data[n+1:])),
			Partial:   flags&timeSeriesValueIsPartial != 0,
		}
		data = data[n+9:]

		if flags&timeSeriesValueHasValues != 0 {
			length, n := binary.Uvarint(data)
			if n <= 0 || length > uint64(len(data)-n)/8 {
				return nil, nil, errTruncatedTimeSeries
			}
			data = data[n:]
			values[i].Values = make([]float64, length)
			for j := range values[i].Values {
				values[i].Values[j] = math.Float64frombits(binary.LittleEndian.Uint64(data[8*j:]))
			}
			data = data[8*length:]
		}
		pointers[i] = &values[i]
	}
	return pointers, data, nil
}
