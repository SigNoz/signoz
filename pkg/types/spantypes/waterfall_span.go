package spantypes

import (
	"fmt"
	"maps"
	"slices"
	"sort"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/aiobservabilitytypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

const (
	// ClickHouse database and table names for trace queries.
	TraceDB           = "signoz_traces"
	TraceTable        = "distributed_signoz_index_v3"
	TraceSummaryTable = "distributed_trace_summary"
)

// ErrTraceNotFound is returned when a trace ID has no matching spans in ClickHouse.
var ErrTraceNotFound = errors.NewNotFoundf(errors.CodeNotFound, "trace not found")

// PostableWaterfall is the request body for the waterfall API.
type PostableWaterfall struct {
	SelectedSpanID   string   `json:"selectedSpanId"`
	UncollapsedSpans []string `json:"uncollapsedSpans"`
}

// Event represents a span event.
// todo():depricate this and use EventV2 everywhere instead while sending to client.
type Event struct {
	Name         string         `json:"name,omitempty"`
	TimeUnixNano uint64         `json:"timeUnixNano,omitempty"`
	AttributeMap map[string]any `json:"attributeMap,omitempty"`
	IsError      bool           `json:"isError,omitempty"`
}

type OtelSpanRef struct {
	TraceId string `json:"traceId,omitempty"`
	SpanId  string `json:"spanId,omitempty"`
	RefType string `json:"refType,omitempty"`
}

// WaterfallSpan represents the span in waterfall response,
// this uses snake_case keys for response as a special case since these
// keys can be directly used to query spans and client need to know the actual fields.
// This pattern should not be copied elsewhere.
type WaterfallSpan struct {
	Span
	Flags      uint32 `json:"flags" required:"true"`
	IsRemote   string `json:"is_remote" required:"true"`
	StatusCode int16  `json:"status_code,omitempty"`

	// The formatted fields hold the span's gen_ai messages or tool call in the OTel GenAI shape, omitted
	// when the span carries neither; FormatterWarnings holds what the converter could not resolve.
	FormattedInput    aiobservabilitytypes.InputMessages  `json:"formattedInput,omitempty"`
	FormattedOutput   aiobservabilitytypes.OutputMessages `json:"formattedOutput,omitempty"`
	FormatterWarnings []string                            `json:"formatterWarnings,omitempty"`

	// Internal tree structure fields
	Children         []*WaterfallSpan `json:"-"`
	SubTreeNodeCount uint64           `json:"sub_tree_node_count" required:"true"`
	HasChildren      bool             `json:"has_children" required:"true"`
	Level            uint64           `json:"level" required:"true"`
}

func NewWaterfallSpanFromMinimal(traceID string, span MinimalSpan) *WaterfallSpan {
	return &WaterfallSpan{
		Span: Span{
			MinimalSpan: span,
			TraceID:     traceID,
			TimeUnix:    uint64(span.StartTime.UnixMilli()),
			Resource:    map[string]string{"service.name": span.ServiceName},
			Attributes:  make(map[string]any),
			Events:      make([]Event, 0),
			References:  make([]OtelSpanRef, 0),
		},
		Children: make([]*WaterfallSpan, 0),
	}
}

func NewWaterfallSpanFromStorable(traceID string, row *StorableSpan) *WaterfallSpan {
	formatted := aiobservabilitytypes.FormatMessages(row.AttributesJSON.Nest())
	return &WaterfallSpan{
		Span:              NewSpan(traceID, row),
		Flags:             row.Flags,
		IsRemote:          row.IsRemote,
		StatusCode:        row.StatusCode,
		Children:          make([]*WaterfallSpan, 0),
		FormattedInput:    formatted.Input,
		FormattedOutput:   formatted.Output,
		FormatterWarnings: formatted.Warnings,
	}
}

// NewMissingWaterfallSpan creates a synthetic placeholder span for a parent that has no recorded data.
func NewMissingWaterfallSpan(spanID, traceID string, startTime time.Time, durationNano uint64) *WaterfallSpan {
	return &WaterfallSpan{
		Span: Span{
			MinimalSpan: MinimalSpan{SpanID: spanID, StartTime: startTime, DurationNano: durationNano},
			SpanDetails: SpanDetails{Name: "Missing Span"},
			TraceID:     traceID,
			TimeUnix:    uint64(startTime.UnixMilli()),
			Events:      make([]Event, 0),
			Attributes:  make(map[string]any),
			Resource:    make(map[string]string),
			References:  make([]OtelSpanRef, 0),
		},
		Children: make([]*WaterfallSpan, 0),
	}
}

func EnrichSelectedSpans(window []*WaterfallSpan, fullSpans []StorableSpan) {
	fullByID := make(map[string]*StorableSpan, len(fullSpans))
	for i := range fullSpans {
		fullByID[fullSpans[i].SpanID] = &fullSpans[i]
	}
	for i, span := range window {
		full, ok := fullByID[span.SpanID]
		if !ok {
			continue // synthesized MissingSpan — keep empty shell
		}
		enriched := NewWaterfallSpanFromStorable(span.TraceID, full)
		enriched.Level = span.Level
		enriched.HasChildren = span.HasChildren
		enriched.SubTreeNodeCount = span.SubTreeNodeCount
		window[i] = enriched
	}
}

func (postable *PostableWaterfall) Validate() error {
	return nil
}

// SortChildren recursively sorts children of each span by StartTime then Name.
func (span *WaterfallSpan) SortChildren() {
	sort.Slice(span.Children, func(i, j int) bool {
		if span.Children[i].StartTime.Equal(span.Children[j].StartTime) {
			return span.Children[i].Name < span.Children[j].Name
		}
		return span.Children[i].StartTime.Before(span.Children[j].StartTime)
	})
	for _, child := range span.Children {
		child.SortChildren()
	}
}

// GetWithoutChildren copies the span without its children, at level. SubTreeNodeCount is preserved
// (must be pre-computed via GetSubtreeNodeCount).
func (span *WaterfallSpan) GetWithoutChildren(level uint64) *WaterfallSpan {
	return &WaterfallSpan{
		Span: Span{
			MinimalSpan: span.MinimalSpan,
			SpanDetails: span.SpanDetails,
			TraceID:     span.TraceID,
			TimeUnix:    span.TimeUnix,
			Scope:       maps.Clone(span.Scope),
			Resource:    maps.Clone(span.Resource),
			Attributes:  maps.Clone(span.Attributes),
			Events:      slices.Clone(span.Events),
			References:  slices.Clone(span.References),
		},
		Flags:             span.Flags,
		IsRemote:          span.IsRemote,
		StatusCode:        span.StatusCode,
		FormattedInput:    slices.Clone(span.FormattedInput),
		FormattedOutput:   slices.Clone(span.FormattedOutput),
		FormatterWarnings: slices.Clone(span.FormatterWarnings),
		Children:          make([]*WaterfallSpan, 0),
		SubTreeNodeCount:  span.SubTreeNodeCount,
		HasChildren:       len(span.Children) > 0,
		Level:             level,
	}
}

// GetSubtreeNodeCount recursively sets SubTreeNodeCount on every span in the subtree.
func (span *WaterfallSpan) GetSubtreeNodeCount() uint64 {
	count := uint64(1)
	for _, child := range span.Children {
		count += child.GetSubtreeNodeCount()
	}
	span.SubTreeNodeCount = count
	return count
}

// FieldValue returns the string representation of field's value on this span for grouping.
// The bool reports whether the field was present with a non-empty value.
func (span *WaterfallSpan) FieldValue(field telemetrytypes.TelemetryFieldKey) (string, bool) {
	switch field.FieldContext {
	case telemetrytypes.FieldContextResource:
		v, ok := span.Resource[field.Name]
		return v, ok
	case telemetrytypes.FieldContextAttribute:
		v, ok := span.Attributes[field.Name]
		if !ok {
			return "", false
		}
		return fmt.Sprintf("%v", v), true
	}
	return "", false
}

func (span *WaterfallSpan) getPreOrderedSpans(uncollapsedSpanIDs map[string]struct{}, selectAll bool, level uint64) []*WaterfallSpan {
	result := []*WaterfallSpan{span.GetWithoutChildren(level)}
	_, isUncollapsed := uncollapsedSpanIDs[span.SpanID]
	if selectAll || isUncollapsed {
		for _, child := range span.Children {
			result = append(result, child.getPreOrderedSpans(uncollapsedSpanIDs, selectAll, level+1)...)
		}
	}
	return result
}

// autoExpandDescendants marks spans within depth levels below span as uncollapsed.
func (span *WaterfallSpan) autoExpandDescendants(remainingDepth int, uncollapsedMap map[string]struct{}) {
	if remainingDepth <= 0 || len(span.Children) == 0 { // leaves have nothing to expand
		return
	}
	uncollapsedMap[span.SpanID] = struct{}{}
	for _, child := range span.Children {
		child.autoExpandDescendants(remainingDepth-1, uncollapsedMap)
	}
}

func (span *WaterfallSpan) getPathToSelectedSpanID(selectedSpanID string) ([]string, bool) {
	path := []string{span.SpanID}
	if span.SpanID == selectedSpanID {
		return path, true
	}

	for _, child := range span.Children {
		childPath, found := child.getPathToSelectedSpanID(selectedSpanID)
		if found {
			path = append(path, childPath...)
			return path, true
		}
	}
	return nil, false
}

// getSpanIndex returns the index of matched span and -1 for no match.
func getSpanIndex(spans []*WaterfallSpan, targetSpanID string) int {
	for i, s := range spans {
		if s != nil && s.SpanID == targetSpanID {
			return i
		}
	}
	return -1
}
