package impltracedetail

import (
	"context"
	"log/slog"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/modules/tracedetail"
	"github.com/SigNoz/signoz/pkg/types/spantypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"go.opentelemetry.io/otel/metric"
)

// formattedSpansLogThreshold is the number of formatted gen_ai spans in one waterfall response above which
// the response is logged, to size the memory the formatted copies of the messages take.
const formattedSpansLogThreshold = 200

type module struct {
	store    spantypes.TraceStore
	settings factory.ScopedProviderSettings
	config   tracedetail.Config
	metrics  *moduleMetrics
}

func NewModule(traceStore spantypes.TraceStore, providerSettings factory.ProviderSettings, cfg tracedetail.Config) *module {
	scopedProviderSettings := factory.NewScopedProviderSettings(providerSettings, "github.com/SigNoz/signoz/pkg/modules/tracedetail/impltracedetail")

	metrics, err := newModuleMetrics(scopedProviderSettings.Meter())
	if err != nil {
		panic(err)
	}

	m := &module{
		config:   cfg,
		store:    traceStore,
		settings: scopedProviderSettings,
		metrics:  metrics,
	}

	m.metrics.waterfallSpanLimit.Record(context.Background(), int64(cfg.Waterfall.MaxLimitToSelectAllSpans), metric.WithAttributes(attrResponseType.String(attrResponseTypeWindowed)))
	m.metrics.flamegraphSpanLimit.Record(context.Background(), int64(cfg.Flamegraph.SelectAllSpansLimit), metric.WithAttributes(attrResponseType.String(attrResponseTypeSampled)))

	return m
}

func (m *module) GetTraceSummary(ctx context.Context, orgID valuer.UUID, traceID string) (*spantypes.TraceStats, error) {
	bounds, err := m.store.GetTraceBounds(ctx, traceID)
	if err != nil {
		return nil, err
	}
	stats, err := m.store.GetTraceStats(ctx, orgID, traceID, bounds)
	if err != nil {
		return nil, err
	}
	if stats.TotalSpans == 0 {
		return nil, spantypes.ErrTraceNotFound
	}
	return stats, nil
}

// GetWaterfallV4 is the OOM-safe V4 waterfall.
// For large traces (NumSpans > effectiveLimit) it uses a two-step fetch:
// minimal fields for all spans to build the tree, then full fields for the
// visible window only. Aggregations are not returned.
func (m *module) GetWaterfallV4(ctx context.Context, orgID valuer.UUID, traceID string, selectedSpanID string, uncollapsedSpans []string) (*spantypes.GettableWaterfallTrace, error) {
	bounds, err := m.store.GetTraceBounds(ctx, traceID)
	if err != nil {
		return nil, err
	}
	windowed := bounds.NumSpans > uint64(m.config.Waterfall.MaxLimitToSelectAllSpans)
	if windowed {
		attrs := metric.WithAttributes(attrResponseType.String(attrResponseTypeWindowed))
		m.metrics.waterfallRequestCount.Add(ctx, 1, attrs)
		m.metrics.waterfallSpanCount.Add(ctx, int64(bounds.NumSpans), attrs)
	}

	var trace *spantypes.GettableWaterfallTrace
	if windowed {
		trace, err = m.getWindowedWaterfall(ctx, traceID, selectedSpanID, uncollapsedSpans, bounds.Start, bounds.End)
	} else {
		trace, err = m.getFullWaterfall(ctx, traceID, bounds)
	}
	if err != nil {
		return nil, err
	}
	if trace.FormattedSpans > formattedSpansLogThreshold {
		m.settings.Logger().WarnContext(ctx, "waterfall response carries many formatted gen_ai spans", slog.String("trace_id", traceID), slog.Int("formatted_spans", trace.FormattedSpans), slog.Int("spans", len(trace.Spans)), slog.Bool("windowed", trace.HasMore))
	}
	return trace, nil
}

func (m *module) getFullWaterfall(ctx context.Context, traceID string, bounds *spantypes.TraceBounds) (*spantypes.GettableWaterfallTrace, error) {
	spanItems, err := m.store.GetTraceSpans(ctx, traceID, bounds)
	if err != nil {
		return nil, err
	}

	if len(spanItems) == 0 {
		return nil, spantypes.ErrTraceNotFound
	}

	nodes := make([]*spantypes.WaterfallSpan, len(spanItems))
	for i := range spanItems {
		nodes[i] = spantypes.NewWaterfallSpanFromStorable(traceID, &spanItems[i])
	}
	waterfallTrace := spantypes.NewWaterfallTraceFromSpans(nodes)
	selectedSpans := waterfallTrace.GetAllSpans()

	return spantypes.NewGettableWaterfallTrace(waterfallTrace, selectedSpans, nil, true), nil
}

func (m *module) GetTraceAggregations(ctx context.Context, traceID string, req *spantypes.PostableTraceAggregations) (*spantypes.GettableTraceAggregations, error) {
	bounds, err := m.store.GetTraceBounds(ctx, traceID)
	if err != nil {
		return nil, err
	}

	traceDurationNs := uint64(bounds.End.UnixNano()) - uint64(bounds.Start.UnixNano())

	results := make([]spantypes.SpanAggregationResult, 0, len(req.Aggregations))
	for _, agg := range req.Aggregations {
		result := spantypes.SpanAggregationResult{Field: agg.Field, Aggregation: agg.Aggregation}
		switch agg.Aggregation {
		case spantypes.SpanAggregationSpanCount:
			result.Value, err = m.store.GetSpanCountByField(ctx, traceID, bounds, agg.Field)
			if err != nil {
				return nil, err
			}
		case spantypes.SpanAggregationDuration:
			durationNs, err2 := m.store.GetSpanDurationByField(ctx, traceID, bounds, agg.Field)
			if err2 != nil {
				return nil, err2
			}
			result.Value = make(map[string]uint64, len(durationNs))
			for k, ns := range durationNs {
				result.Value[k] = ns / 1_000_000
			}
		case spantypes.SpanAggregationExecutionTimePercentage:
			durationNs, err2 := m.store.GetSpanDurationByField(ctx, traceID, bounds, agg.Field)
			if err2 != nil {
				return nil, err2
			}
			result.Value = make(map[string]uint64, len(durationNs))
			if traceDurationNs > 0 {
				for k, ns := range durationNs {
					result.Value[k] = ns * 100 / traceDurationNs
				}
			}
		}
		results = append(results, result)
	}
	return &spantypes.GettableTraceAggregations{Aggregations: results}, nil
}

func (m *module) GetFlamegraph(ctx context.Context, traceID string, selectedSpanID string, selectFields []telemetrytypes.TelemetryFieldKey) (*spantypes.GettableFlamegraphTrace, error) {
	bounds, err := m.store.GetTraceBounds(ctx, traceID)
	if err != nil {
		return nil, err
	}
	if bounds.NumSpans <= uint64(m.config.Flamegraph.SelectAllSpansLimit) {
		return m.getFullFlamegraph(ctx, traceID, bounds, selectFields)
	}
	m.metrics.flamegraphRequestCount.Add(ctx, 1, metric.WithAttributes(attrResponseType.String(attrResponseTypeSampled)))
	return m.getWindowedFlamegraph(ctx, traceID, selectedSpanID, bounds, selectFields)
}

// getWindowedWaterfall builds the waterfall tree with minimal data and then returns only a window of full spans.
func (m *module) getWindowedWaterfall(ctx context.Context, traceID, selectedSpanID string, uncollapsedSpans []string, start, end time.Time) (*spantypes.GettableWaterfallTrace, error) {
	// Step 1: minimal fetch → build full tree → select visible window
	minimalSpans, err := m.store.GetMinimalSpans(ctx, traceID, start, end)
	if err != nil {
		return nil, err
	}
	if len(minimalSpans) == 0 {
		return nil, spantypes.ErrTraceNotFound
	}

	nodes := make([]*spantypes.WaterfallSpan, len(minimalSpans))
	for i := range minimalSpans {
		nodes[i] = spantypes.NewWaterfallSpanFromMinimal(traceID, minimalSpans[i])
	}
	waterfallTrace := spantypes.NewWaterfallTraceFromSpans(nodes)

	selectedSpans, uncollapsedSpans := waterfallTrace.GetSelectedSpans(
		uncollapsedSpans,
		selectedSpanID,
		m.config.Waterfall.SpanPageSize,
		m.config.Waterfall.MaxDepthToAutoExpand,
	)

	// Keep only response metadata and the page while waiting for details.
	// The traversal subslice otherwise retains every visible span, and
	// internal child links retain collapsed subtrees. This tree is local.
	result := spantypes.NewGettableWaterfallTrace(waterfallTrace, nil, uncollapsedSpans, false)
	page := make([]*spantypes.WaterfallSpan, len(selectedSpans))
	spanIDs := make([]string, len(selectedSpans))
	for i, span := range selectedSpans {
		span.Children = nil
		page[i] = span
		spanIDs[i] = span.SpanID
	}

	// Step 2: full fetch for the selected window only
	fullSpans, err := m.store.GetTraceSpansByIDs(ctx, traceID, start, end, spanIDs)
	if err != nil {
		return nil, err
	}

	spantypes.EnrichSelectedSpans(page, fullSpans)
	result.SetSpans(page)
	return result, nil
}

func (m *module) GetThread(ctx context.Context, orgID valuer.UUID, traceID string, query *spantypes.ThreadQuery) (*spantypes.GettableTraceThread, error) {
	bounds, err := m.store.GetTraceBounds(ctx, traceID)
	if err != nil {
		return nil, err
	}

	// One extra row per side signals a next/prev page; NewGettableTraceThread trims the response back to query.Limit.
	page := spantypes.ThreadPage{Limit: query.Limit + 1}
	switch {
	case query.SpanID != "":
		// Window centred on the span: fetch both directions, NewGettableTraceThread splits the limit.
		anchor, err := m.store.GetThreadCursor(ctx, traceID, bounds, query.SpanID)
		if err != nil {
			return nil, err
		}
		before, err := m.store.GetThreadSpans(ctx, orgID, traceID, bounds, spantypes.ThreadPage{Cursor: anchor, From: spantypes.ThreadBefore, Limit: page.Limit})
		if err != nil {
			return nil, err
		}
		// ThreadAt keeps the anchor when it carries messages; otherwise the filter drops it.
		after, err := m.store.GetThreadSpans(ctx, orgID, traceID, bounds, spantypes.ThreadPage{Cursor: anchor, From: spantypes.ThreadAt, Limit: page.Limit})
		if err != nil {
			return nil, err
		}
		return spantypes.NewGettableTraceThread(traceID, query, before, after), nil
	case query.Before != nil:
		page.Cursor, page.From = query.Before, spantypes.ThreadBefore
		before, err := m.store.GetThreadSpans(ctx, orgID, traceID, bounds, page)
		if err != nil {
			return nil, err
		}
		return spantypes.NewGettableTraceThread(traceID, query, before, nil), nil
	default:
		// nil for the first page.
		page.Cursor = query.After
		after, err := m.store.GetThreadSpans(ctx, orgID, traceID, bounds, page)
		if err != nil {
			return nil, err
		}
		return spantypes.NewGettableTraceThread(traceID, query, nil, after), nil
	}
}

func (m *module) getFullFlamegraph(ctx context.Context, traceID string, bounds *spantypes.TraceBounds, selectFields []telemetrytypes.TelemetryFieldKey) (*spantypes.GettableFlamegraphTrace, error) {
	fullSpans, err := m.store.GetFlamegraphSpans(ctx, traceID, bounds.Start, bounds.End, nil)
	if err != nil {
		return nil, err
	}
	if len(fullSpans) == 0 {
		return nil, spantypes.ErrTraceNotFound
	}
	flamegraphTrace := spantypes.NewFlamegraphTraceFromStorable(fullSpans, selectFields)
	start, end := flamegraphTrace.TimeRange()
	return spantypes.NewGettableFlamegraphTrace(flamegraphTrace.GetAllLevels(), start, end, false), nil
}

// getWindowedFlamegraph returns a window of a max levels and max sampled spans per level around the selected span.
func (m *module) getWindowedFlamegraph(ctx context.Context, traceID, selectedSpanID string, bounds *spantypes.TraceBounds, selectFields []telemetrytypes.TelemetryFieldKey) (*spantypes.GettableFlamegraphTrace, error) {
	minimalSpans, err := m.store.GetMinimalSpans(ctx, traceID, bounds.Start, bounds.End)
	if err != nil {
		return nil, err
	}
	if len(minimalSpans) == 0 {
		return nil, spantypes.ErrTraceNotFound
	}

	flamegraphTrace := spantypes.NewFlamegraphTraceFromMinimal(minimalSpans)
	minimalSpans = nil //nolint:ineffassign,wastedassign // release backing array before further db calls

	start, end := flamegraphTrace.TimeRange()

	cfg := m.config.Flamegraph
	selectedSpans := flamegraphTrace.GetSelectedLevels(selectedSpanID, cfg.MaxSelectedLevels, cfg.MaxSpansPerLevel, cfg.SamplingTopLatencySpansCount, cfg.SamplingBucketCount)
	if len(selectedSpans) == 0 {
		return nil, spantypes.ErrTraceNotFound
	}

	fullSpans, err := m.store.GetFlamegraphSpans(ctx, traceID, bounds.Start, bounds.End, spantypes.FlamegraphWindowSpanIDs(selectedSpans))
	if err != nil {
		return nil, err
	}

	enrichedSpans := flamegraphTrace.EnrichSelectedSpans(selectedSpans, fullSpans, selectFields)
	return spantypes.NewGettableFlamegraphTrace(enrichedSpans, start, end, true), nil
}

func (m *module) GetTraceHighlights(ctx context.Context, orgID valuer.UUID, traceID string, query *spantypes.TraceHighlightsQuery) (*spantypes.TraceHighlights, error) {
	bounds, err := m.store.GetTraceBounds(ctx, traceID)
	if err != nil {
		return nil, err
	}
	skeleton, err := m.store.GetTraceSkeleton(ctx, orgID, traceID, bounds)
	if err != nil {
		return nil, err
	}
	return spantypes.NewTraceHighlights(skeleton, query), nil
}

func (m *module) GetTraceSpan(ctx context.Context, traceID string, spanID string) (*spantypes.Span, error) {
	bounds, err := m.store.GetTraceBounds(ctx, traceID)
	if err != nil {
		return nil, err
	}
	rows, err := m.store.GetTraceSpansByIDs(ctx, traceID, bounds.Start, bounds.End, []string{spanID})
	if err != nil {
		return nil, err
	}
	if len(rows) == 0 {
		return nil, errors.NewNotFoundf(spantypes.ErrCodeTraceSpanNotFound, "span %s not found in trace %s", spanID, traceID)
	}
	span := spantypes.NewSpan(traceID, &rows[0])
	return &span, nil
}

func (m *module) ListTraceSpans(ctx context.Context, orgID valuer.UUID, traceID string, query *spantypes.SpanListQuery) (*spantypes.SpanList, error) {
	bounds, err := m.store.GetTraceBounds(ctx, traceID)
	if err != nil {
		return nil, err
	}
	// The search runs before the tree is loaded, so that a query that cannot be parsed fails early.
	var search *spantypes.SpanSearch
	if query.Query != "" {
		search, err = m.store.SearchTraceSpans(ctx, orgID, traceID, bounds, query.Query)
		if err != nil {
			return nil, err
		}
	}
	skeleton, err := m.store.GetTraceSkeleton(ctx, orgID, traceID, bounds)
	if err != nil {
		return nil, err
	}
	page, err := spantypes.NewSpanListPage(skeleton, query, search)
	if err != nil {
		return nil, err
	}

	// The full rows of the page's spans are read only for selected fields and for search() snippets.
	var rows []spantypes.StorableSpan
	if page.ReadsAttributes() {
		rows, err = m.store.GetTraceSpansByIDs(ctx, traceID, bounds.Start, bounds.End, page.SpanIDs())
		if err != nil {
			return nil, err
		}
	}
	return spantypes.NewSpanList(page, rows), nil
}
