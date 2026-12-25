package impltracedetail

import (
	"fmt"
	"testing"

	"github.com/SigNoz/signoz/pkg/types/spantypes"
	"github.com/stretchr/testify/require"
)

// A search through an unrelated subtree must not uncollapse it. The selected
// span stays collapsed unless the caller explicitly expanded it.
func TestWaterfallSelectionAcrossBranches(t *testing.T) {
	left := mkSpan("a", "svc", mkSpan("hidden", "svc"))
	target := mkSpan("target", "svc", mkSpan("child", "svc"))
	right := mkSpan("b", "svc", target)
	roots := []*spantypes.WaterfallSpan{mkSpan("first", "svc", left), mkSpan("second", "svc", right)}
	trace := getWaterfallTrace(roots, buildSpanMap(roots...))
	rows, expanded := trace.GetSelectedSpans([]string{"first"}, "target", 5, 2)
	require.Equal(t, []string{"first", "a", "second", "b", "target"}, spanIDs(rows))
	require.ElementsMatch(t, []string{"first", "second", "b"}, expanded)
	require.Equal(t, uint64(2), rows[4].Level)
	require.True(t, rows[4].HasChildren)

	rows, expanded = trace.GetSelectedSpans(nil, "absent", 5, 2)
	require.Equal(t, []string{"first", "second"}, spanIDs(rows))
	require.Empty(t, expanded)
	require.Equal(t, []string{"first", "a", "hidden", "second", "b", "target", "child"}, spanIDs(trace.GetAllSpans()))
}

func TestWaterfallWindowAcrossRoots(t *testing.T) {
	roots := []*spantypes.WaterfallSpan{
		mkSpan("first", "svc", mkSpan("a", "svc")),
		mkSpan("second", "svc", mkSpan("b", "svc", mkSpan("target", "svc"))),
		mkSpan("third", "svc"),
		mkSpan("fourth", "svc"),
		mkSpan("fifth", "svc"),
	}
	trace := getWaterfallTrace(roots, buildSpanMap(roots...))
	rows, _ := trace.GetSelectedSpans([]string{"first"}, "target", 5, 0)
	require.Equal(t, []string{"second", "b", "target", "third", "fourth"}, spanIDs(rows))
}

func BenchmarkWaterfallTraversal(b *testing.B) {
	for _, n := range []int{256, 1024, 4096} {
		roots, nodes, _ := makeChain(n)
		trace := getWaterfallTrace([]*spantypes.WaterfallSpan{roots}, nodes)
		selected := fmt.Sprintf("span%d", n-1)
		b.Run(fmt.Sprintf("selected/%d", n), func(b *testing.B) {
			b.ReportAllocs()
			for b.Loop() {
				trace.GetSelectedSpans(nil, selected, 500, 5)
			}
		})
		b.Run(fmt.Sprintf("all/%d", n), func(b *testing.B) {
			b.ReportAllocs()
			for b.Loop() {
				trace.GetAllSpans()
			}
		})
	}
}
