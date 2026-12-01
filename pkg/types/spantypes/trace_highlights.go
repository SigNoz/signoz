package spantypes

type GetTraceHighlightsParams struct {
	Views []SpanListView `query:"views" description:"The lists to return. Default: all."`
	Limit int            `query:"limit" description:"Spans in each list. Default: 10. Maximum: 1000."`
}

type TraceServiceStats struct {
	ServiceName    string `json:"serviceName" required:"true"`
	SpanCount      uint64 `json:"spanCount" required:"true"`
	ErrorSpanCount uint64 `json:"errorSpanCount" required:"true"`
	OwnTimeNano    uint64 `json:"ownTimeNano" required:"true" description:"Sum of the own time of the service's spans."`
}

// TraceHighlights shows where to look in a trace. Each list is the first page of the span list with
// the view it is named after, and is left out when that view was not asked for.
type TraceHighlights struct {
	Services         []TraceServiceStats `json:"services" required:"true" nullable:"false" description:"Highest own time first."`
	ErrorOrigins     *SpanList           `json:"errorOrigins,omitempty" description:"First page of the error_origins view."`
	UnmarkedFailures *SpanList           `json:"unmarkedFailures,omitempty" description:"First page of the unmarked_failures view."`
	TimeSpent        *SpanList           `json:"timeSpent,omitempty" description:"First page of the time_spent view."`
	AIUsage          *SpanList           `json:"aiUsage,omitempty" description:"First page of the ai_usage view."`
	Links            *SpanList           `json:"links,omitempty" description:"First page of the links view."`
}
