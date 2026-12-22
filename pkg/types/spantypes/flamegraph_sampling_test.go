package spantypes

import (
	"fmt"
	"slices"
	"testing"

	"github.com/stretchr/testify/require"
)

func TestSampleLevel(t *testing.T) {
	trace := FlamegraphTrace{startTime: 10, endTime: 20}
	spans := []*FlamegraphSpan{
		{SpanID: "a", Timestamp: 10, DurationNano: 5},
		{SpanID: "b", Timestamp: 10, DurationNano: 5},
		{SpanID: "c", Timestamp: 10, DurationNano: 5},
		{SpanID: "d", Timestamp: 11, DurationNano: 5},
		{SpanID: "e", Timestamp: 12, DurationNano: 1},
		{SpanID: "f", Timestamp: 15, DurationNano: 2},
		{SpanID: "g", Timestamp: 16, DurationNano: 1},
		{SpanID: "h", Timestamp: 20, DurationNano: 0},
	}
	for _, tc := range []struct {
		name, selected string
		top            int
		want           []string
	}{
		{"tied cutoff", "e", 1, []string{"a", "b", "c", "e", "f", "g"}},
		{"selected in top", "a", 1, []string{"a", "b", "c", "f", "g"}},
		{"selected in bucket", "f", 0, []string{"a", "b", "f", "g", "h"}},
		{"all in top", "a", 10, []string{"a", "b", "c", "d", "e", "f", "g", "h"}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			for offset := range spans {
				input := slices.Concat(spans[offset:], spans[:offset])
				got := trace.sampleLevel(input, tc.selected, true, tc.top, 2)
				var ids []string
				for _, s := range got {
					ids = append(ids, s.SpanID)
				}
				require.Equal(t, tc.want, ids, "rotation %d", offset)
			}
		})
	}
}

func BenchmarkSampleLevel(b *testing.B) {
	for _, n := range []int{128, 10000, 100000} {
		b.Run(fmt.Sprint(n), func(b *testing.B) {
			trace := FlamegraphTrace{endTime: 1000000}
			spans := make([]*FlamegraphSpan, n)
			for i := range spans {
				spans[i] = &FlamegraphSpan{SpanID: fmt.Sprint(i), Timestamp: uint64(i * 7919 % 900000), DurationNano: uint64(i * 3571 % 100003)}
			}
			b.ReportAllocs()
			for b.Loop() {
				trace.sampleLevel(spans, "1", true, 5, 50)
			}
		})
	}
}

// Late arrivals can displace several batches of candidates. Spans that
// fall out of the top k are still eligible for the time bucket.
func TestSampleLevelLateWinners(t *testing.T) {
	trace := FlamegraphTrace{startTime: 1, endTime: 10}
	var spans []*FlamegraphSpan
	for i := 1; i <= 11; i++ {
		spans = append(spans, &FlamegraphSpan{SpanID: fmt.Sprint(i), Timestamp: 1, DurationNano: uint64(i)})
	}
	got := trace.sampleLevel(spans, "1", false, 3, 1)
	require.ElementsMatch(t, spans[6:], got)
}
