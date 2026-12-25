package querybuildertypesv5

import (
	"encoding/json"
	"fmt"
	"math/rand/v2"
	"testing"
	"time"

	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

func benchmarkTraceList(rowCount int) *QueryRangeResponse {
	rng := rand.New(rand.NewPCG(1, 2))
	rows := make([]*RawRow, rowCount)
	for i := range rows {
		attributes := make(map[string]any, 24)
		for a := range 16 {
			attributes[fmt.Sprintf("http.request.attribute_%d", a)] = fmt.Sprintf("/api/v1/resource/%d?<q>=%d", rng.IntN(5000), rng.IntN(100))
		}
		for a := range 4 {
			attributes[fmt.Sprintf("numeric.attribute_%d", a)] = rng.Float64() * 1000
		}
		resource := make(map[string]string, 12)
		for r := range 12 {
			resource[fmt.Sprintf("k8s.resource.attribute_%d", r)] = fmt.Sprintf("value-%d", rng.IntN(50))
		}
		timestamp := time.Unix(1766430000, int64(i)*1_234_567).UTC()
		rows[i] = &RawRow{
			Timestamp: timestamp,
			Data: map[string]any{
				"timestamp": timestamp, "trace_id": fmt.Sprintf("%032x", rng.Uint64()), "span_id": fmt.Sprintf("%016x", rng.Uint64()),
				"parent_span_id": fmt.Sprintf("%016x", rng.Uint64()), "name": "POST /api/v5/query_range", "kind": int8(2),
				"kind_string": "Server", "duration_nano": rng.Uint64N(1e10), "has_error": false, "status_code": int16(0),
				"status_message": "", "flags": uint32(1), "trace_state": "", "http_method": "POST", "http_url": "https://example.com/a?b=1&c=2",
				"attributes": attributes, "resource": resource, "events": []any{}, "links": []any{},
			},
		}
	}
	return &QueryRangeResponse{Type: RequestTypeRaw, Data: QueryData{Results: []any{&RawData{QueryName: "A", Rows: rows}}}}
}

func benchmarkTimeSeries(seriesCount, pointCount int) *QueryRangeResponse {
	rng := rand.New(rand.NewPCG(1, 2))
	series := make([]*TimeSeries, seriesCount)
	for i := range series {
		values := make([]*TimeSeriesValue, pointCount)
		for p := range values {
			values[p] = &TimeSeriesValue{Timestamp: 1766430000000 + int64(p)*60_000, Value: rng.Float64() * 1000, Partial: p == 0}
		}
		series[i] = &TimeSeries{
			Labels: []*Label{{Key: telemetrytypes.TelemetryFieldKey{Name: "service.name"}, Value: fmt.Sprintf("service-%d", i)}},
			Values: values,
		}
	}
	return &QueryRangeResponse{Type: RequestTypeTimeSeries, Data: QueryData{Results: []any{&TimeSeriesData{
		QueryName: "A", Aggregations: []*AggregationBucket{{Index: 0, Alias: "__result_0", Series: series}},
	}}}}
}

func BenchmarkQueryRangeResponseMarshalJSON(b *testing.B) {
	for name, response := range map[string]*QueryRangeResponse{
		"TraceList1000":        benchmarkTraceList(1000),
		"TimeSeries200x300":    benchmarkTimeSeries(200, 300),
		"TimeSeriesSmall10x60": benchmarkTimeSeries(10, 60),
	} {
		b.Run(name, func(b *testing.B) {
			b.ReportAllocs()
			for b.Loop() {
				body, err := json.Marshal(response)
				if err != nil {
					b.Fatal(err)
				}
				b.SetBytes(int64(len(body)))
			}
		})
	}
}
