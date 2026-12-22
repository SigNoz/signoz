package impltracedetail

import (
	"context"
	"fmt"
	"testing"
	"time"

	"github.com/ClickHouse/clickhouse-go/v2/lib/chcol"
	"github.com/SigNoz/signoz/pkg/modules/tracedetail"
	"github.com/SigNoz/signoz/pkg/types/spantypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrystoretypes"
	"github.com/stretchr/testify/require"
)

type pageStore struct{ spantypes.TraceStore }

func (pageStore) GetMinimalSpans(context.Context, string, time.Time, time.Time) ([]spantypes.MinimalSpan, error) {
	rows := []spantypes.MinimalSpan{{SpanID: "child", ParentSpanID: "gap", StartTime: time.Unix(1, 0)}}
	for i := range 20 {
		rows = append(rows, spantypes.MinimalSpan{SpanID: fmt.Sprint(i), StartTime: time.Unix(2, int64(i))})
	}
	return rows, nil
}

func (pageStore) GetTraceSpansByIDs(_ context.Context, _ string, _, _ time.Time, ids []string) ([]spantypes.StorableSpan, error) {
	var result []spantypes.StorableSpan
	for _, id := range ids {
		if id != "gap" {
			row := spantypes.StorableSpan{Span: spantypes.Span{SpanID: id, Name: "loaded"}}
			if id == "0" {
				attrs := chcol.NewJSON()
				attrs.SetValueAtPath("gen_ai.input.messages", `[{"role":"user","content":"hi"}]`)
				row.AttributesJSON = telemetrystoretypes.NewJSONValue(*attrs)
			}
			result = append(result, row)
		}
	}
	return result, nil
}

func TestWindowedWaterfallReleasesTraversal(t *testing.T) {
	m := module{store: pageStore{}, config: tracedetail.Config{Waterfall: tracedetail.WaterfallConfig{SpanPageSize: 5}}}
	page, err := m.getWindowedWaterfall(t.Context(), "trace", "gap", nil, time.Time{}, time.Time{})
	require.NoError(t, err)
	require.Equal(t, []string{"gap", "0", "1", "2", "3"}, spanIDs(page.Spans))
	require.True(t, page.HasMore)
	require.True(t, page.HasMissingSpans)
	require.Equal(t, "loaded", page.Spans[1].Name)
	require.Equal(t, 1, page.FormattedSpans)
	require.Equal(t, "Missing Span", page.RootServiceEntryPoint)
	gap := page.Spans[0]
	require.True(t, gap.HasChildren)
	require.EqualValues(t, 2, gap.SubTreeNodeCount)
	t.Run("no off-page slots", func(t *testing.T) { require.Equal(t, len(page.Spans), cap(page.Spans)) })
	t.Run("no hidden subtree", func(t *testing.T) { require.Nil(t, gap.Children) })
}
