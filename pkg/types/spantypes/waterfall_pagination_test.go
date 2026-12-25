package spantypes

import (
	"fmt"
	"slices"
	"testing"
	"time"

	"github.com/stretchr/testify/require"
)

func TestWaterfallOrderPrecedence(t *testing.T) {
	node := func(id, name string, ns int64) *WaterfallSpan {
		return &WaterfallSpan{Span: Span{SpanID: id, Name: name}, StartTime: time.Unix(1, ns)}
	}
	a, b, d, e := node("a", "z", 1), node("b", "z", 1), node("d", "a", 1), node("e", "z", 0)
	p := &WaterfallSpan{Children: []*WaterfallSpan{b, a, d, e}}
	p.SortChildren()
	require.Equal(t, []*WaterfallSpan{e, d, a, b}, p.Children)
}

func TestWaterfallWindowTies(t *testing.T) {
	for _, parent := range []string{"", "root"} {
		t.Run(fmt.Sprintf("parent=%q", parent), func(t *testing.T) {
			var nodes []*WaterfallSpan
			if parent != "" {
				nodes = append(nodes, NewWaterfallSpanFromMinimal("trace", MinimalSpan{SpanID: parent, StartTime: time.Unix(1, 0)}))
			}
			for i := 11; i >= 0; i-- {
				nodes = append(nodes, NewWaterfallSpanFromMinimal("trace", MinimalSpan{
					SpanID: fmt.Sprintf("%02d", i), ParentSpanID: parent, StartTime: time.Unix(1, 1),
				}))
			}
			window, _ := NewWaterfallTraceFromSpans(nodes).GetSelectedSpans(nil, "06", 5, 0)
			var ids []string
			for _, span := range window {
				ids = append(ids, span.SpanID)
			}
			require.Equal(t, []string{"04", "05", "06", "07", "08"}, ids)
		})
	}
}

func TestMissingParentUsesEarliestChild(t *testing.T) {
	for _, reverse := range []bool{false, true} {
		for _, duplicate := range []bool{false, true} {
			rows := []MinimalSpan{
				{SpanID: "late", ParentSpanID: "gap", StartTime: time.UnixMilli(9), DurationNano: 90},
				{SpanID: "real", StartTime: time.UnixMilli(5), DurationNano: 50},
				{SpanID: "b", ParentSpanID: "gap", StartTime: time.UnixMilli(1).Add(3), DurationNano: 20},
				{SpanID: "a", ParentSpanID: "gap", StartTime: time.UnixMilli(1).Add(3), DurationNano: 10},
				{SpanID: "0", ParentSpanID: "gap", StartTime: time.UnixMilli(1).Add(4), DurationNano: 4},
			}
			if duplicate {
				rows = append(rows, rows[1])
			}
			if reverse {
				slices.Reverse(rows)
			}
			var nodes []*WaterfallSpan
			for _, row := range rows {
				nodes = append(nodes, NewWaterfallSpanFromMinimal("trace", row))
			}
			trace := NewWaterfallTraceFromSpans(nodes)
			require.Len(t, trace.TraceRoots, 2)
			gap := trace.TraceRoots[0]
			require.Equal(t, "gap", gap.SpanID)
			require.Equal(t, time.UnixMilli(1).Add(3), gap.StartTime)
			require.Equal(t, uint64(1), gap.TimeUnix)
			require.Equal(t, uint64(10), gap.DurationNano)
			require.Len(t, gap.Children, 4)
			require.Equal(t, uint64(50), trace.TraceRoots[1].DurationNano)
		}
	}
}

func TestWindowAroundIndex(t *testing.T) {
	for _, tc := range []struct {
		name                               string
		selected, total, limit, start, end int
	}{
		{"one span", 5, 10, 1, 5, 6},
		{"uneven split", 5, 10, 7, 3, 10},
		{"near start", 1, 10, 4, 0, 4},
		{"near end", 9, 10, 4, 6, 10},
		{"no selection", -1, 10, 3, 0, 3},
		{"short trace", 2, 3, 7, 0, 3},
		{"empty", -1, 0, 1, 0, 0},
		{"default", 300, 1000, 500, 100, 600},
	} {
		t.Run(tc.name, func(t *testing.T) {
			start, end := windowAroundIndex(tc.selected, tc.total, float64(tc.limit))
			require.Equal(t, []int{tc.start, tc.end}, []int{start, end})
		})
	}
}
