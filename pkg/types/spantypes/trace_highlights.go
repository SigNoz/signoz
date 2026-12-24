package spantypes

import (
	"slices"
)

const highlightsDefaultLimit = 10

type GetTraceHighlightsParams struct {
	Views []SpanListView `query:"views" description:"The lists to return. Default: all."`
	Limit int            `query:"limit" description:"Spans in each list. Default: 10. Maximum: 1000."`
}

type TraceServiceStats struct {
	ServiceName                  string `json:"serviceName" required:"true"`
	SpanCount                    uint64 `json:"spanCount" required:"true"`
	ErrorSpanCount               uint64 `json:"errorSpanCount" required:"true"`
	OwnTimeNano                  uint64 `json:"ownTimeNano" required:"true" description:"Sum of own time across all spans of this service, including Client and Producer spans."`
	OwnTimeExcludingOutboundNano uint64 `json:"ownTimeExcludingOutboundNano" required:"true" description:"Sum of own time across this service's spans excluding Client and Producer spans. This estimates local work and can include other waits."`
}

// TraceHighlights shows where to look in a trace. Each list is the first page of the span list with
// the view it is named after, and is left out when that view was not asked for.
type TraceHighlights struct {
	Services         []TraceServiceStats `json:"services" required:"true" nullable:"false" description:"Sorted by ownTimeNano, highest first."`
	ErrorOrigins     *SpanList           `json:"errorOrigins,omitempty" description:"First page of the error_origins view."`
	UnmarkedFailures *SpanList           `json:"unmarkedFailures,omitempty" description:"First page of the unmarked_failures view."`
	TimeSpent        *SpanList           `json:"timeSpent,omitempty" description:"First page of the time_spent view."`
	AIUsage          *SpanList           `json:"aiUsage,omitempty" description:"First page of the ai_usage view."`
	Links            *SpanList           `json:"links,omitempty" description:"First page of the links view."`
}

type TraceHighlightsQuery struct {
	Views []SpanListView
	Limit int
}

func NewTraceHighlightsQuery(params *GetTraceHighlightsParams) (*TraceHighlightsQuery, error) {
	limit, err := pageLimit("limit", params.Limit, highlightsDefaultLimit)
	if err != nil {
		return nil, err
	}
	query := &TraceHighlightsQuery{Limit: limit}
	for _, view := range params.Views {
		if err := validateSpanListView(view); err != nil {
			return nil, err
		}
		if !slices.Contains(query.Views, view) {
			query.Views = append(query.Views, view)
		}
	}
	if len(query.Views) == 0 {
		for _, view := range SpanListView("").Enum() {
			query.Views = append(query.Views, view.(SpanListView))
		}
	}
	return query, nil
}

// NewTraceHighlights builds the first page of each requested view from the tree.
func NewTraceHighlights(skeleton *TraceSkeleton, query *TraceHighlightsQuery) *TraceHighlights {
	highlights := &TraceHighlights{Services: skeleton.serviceStats()}
	for _, view := range query.Views {
		list := NewSpanList(skeleton.page(skeleton.treeOrder, view, 0, query.Limit), nil)
		switch view {
		case SpanListViewErrorOrigins:
			highlights.ErrorOrigins = list
		case SpanListViewUnmarkedFailures:
			highlights.UnmarkedFailures = list
		case SpanListViewTimeSpent:
			highlights.TimeSpent = list
		case SpanListViewAIUsage:
			highlights.AIUsage = list
		case SpanListViewLinks:
			highlights.Links = list
		}
	}
	return highlights
}
