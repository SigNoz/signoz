package spantypes

import (
	"maps"

	"github.com/SigNoz/signoz/pkg/errors"
)

const (
	SpanListViewErrorOrigins     SpanListView = "error_origins"
	SpanListViewUnmarkedFailures SpanListView = "unmarked_failures"
	SpanListViewTimeSpent        SpanListView = "time_spent"
	SpanListViewAIUsage          SpanListView = "ai_usage"
	SpanListViewLinks            SpanListView = "links"
)

const (
	UnmarkedFailureHTTP4xx        UnmarkedFailureKind = "http_4xx"
	UnmarkedFailureHTTP5xx        UnmarkedFailureKind = "http_5xx"
	UnmarkedFailureGRPCStatus     UnmarkedFailureKind = "grpc_status"
	UnmarkedFailureExceptionEvent UnmarkedFailureKind = "exception_event"
)

var ErrCodeTraceSpanNotFound = errors.MustNewCode("trace_span_not_found")

// SpanListView keeps the spans of one kind out of the spans a route covers, in that kind's order.
// It is a plain string so that a list of views binds from a repeated query parameter.
type SpanListView string

func (SpanListView) Enum() []any {
	return []any{SpanListViewErrorOrigins, SpanListViewUnmarkedFailures, SpanListViewTimeSpent, SpanListViewAIUsage, SpanListViewLinks}
}

// UnmarkedFailureKind says why a span without the error flag is in the unmarked_failures list. It is
// a plain string so that omitempty leaves it out: the response encoder does not omit a zero struct.
type UnmarkedFailureKind string

func (UnmarkedFailureKind) Enum() []any {
	return []any{UnmarkedFailureHTTP4xx, UnmarkedFailureHTTP5xx, UnmarkedFailureGRPCStatus, UnmarkedFailureExceptionEvent}
}

// ListTraceSpansParams is shared by every route that returns a list of spans: the route decides
// which spans it covers, and these narrow and page them.
type ListTraceSpansParams struct {
	View         SpanListView `query:"view" description:"Keeps only the spans of one kind, judged on the whole trace, by start time unless stated. error_origins: error spans with no failing child. unmarked_failures: spans not marked as errors with a 4xx or 5xx response, a non-OK gRPC status or an exception event. time_spent: one span per same-name sibling group, by the group's own time. ai_usage: spans with gen_ai token or cost usage, with those attributes, by cost, else tokens. links: spans that link to other spans."`
	Query        string       `query:"query" description:"A filter expression, for example: search('worldpay') AND has_error = true. search() matches text, ignoring case, in the name, status message, attributes, resource attributes and events; a second argument limits it to span, attribute, resource or event. Applied before view."`
	SelectFields []string     `query:"selectFields" description:"Attributes or resource attributes to add to each span, for example http.route or resource.k8s.pod.name. Default: service.name only."`
	Offset       int          `query:"offset" description:"Number of spans to skip. Default: 0."`
	Limit        int          `query:"limit" description:"Number of spans to return. Default: 50. Maximum: 1000."`
}

// Span is a stored span. Apart from time_unix, its keys are the stored field names, so each is also
// a key a query filter accepts. Attributes, Resource and Events hold everything when one span is
// read, and only the selected fields in a list.
type Span struct {
	SpanID             string            `json:"span_id" required:"true"`
	TraceID            string            `json:"trace_id" required:"true"`
	ParentSpanID       string            `json:"parent_span_id" required:"true" description:"Empty for a root."`
	Name               string            `json:"name" required:"true"`
	KindString         string            `json:"kind_string" required:"true" description:"For example Server, Client or Internal."`
	TimeUnix           uint64            `json:"time_unix" required:"true" description:"Start time, in Unix milliseconds."`
	DurationNano       uint64            `json:"duration_nano" required:"true"`
	HasError           bool              `json:"has_error" required:"true"`
	StatusCodeString   string            `json:"status_code_string" required:"true"`
	StatusMessage      string            `json:"status_message" required:"true" description:"Usually the error text."`
	ResponseStatusCode string            `json:"response_status_code" required:"true" description:"HTTP or gRPC status code, for example 404."`
	HTTPMethod         string            `json:"http_method,omitempty" description:"Omitted when empty, and in a list unless selected."`
	HTTPURL            string            `json:"http_url,omitempty" description:"Omitted when empty, and in a list unless selected."`
	HTTPHost           string            `json:"http_host,omitempty" description:"Host or server address. Omitted when empty, and in a list unless selected."`
	ExternalHTTPMethod string            `json:"external_http_method,omitempty" description:"Method of an outgoing HTTP call. Omitted when empty, and in a list unless selected."`
	ExternalHTTPURL    string            `json:"external_http_url,omitempty" description:"Host of an outgoing HTTP call. Omitted when empty, and in a list unless selected."`
	DBName             string            `json:"db_name,omitempty" description:"Omitted when empty, and in a list unless selected."`
	DBOperation        string            `json:"db_operation,omitempty" description:"Omitted when empty, and in a list unless selected."`
	TraceState         string            `json:"trace_state,omitempty" description:"W3C trace state. Omitted when empty, and in a list unless selected."`
	Scope              Scope             `json:"scope,omitempty" description:"Instrumentation scope. Omitted when empty, and in a list unless selected."`
	Resource           map[string]string `json:"resource" required:"true" nullable:"false" description:"Always has service.name. All of them for a span read by ID; the selected ones in a list."`
	Attributes         map[string]any    `json:"attributes" required:"true" nullable:"false" description:"All of them for a span read by ID; the selected ones in a list."`
	Events             []Event           `json:"events" required:"true" nullable:"false" description:"All of them for a span read by ID; none in a list."`
	References         []OtelSpanRef     `json:"references" required:"true" nullable:"false" description:"The parent as CHILD_OF, and each span link as FOLLOWS_FROM."`
}

// NewSpan returns the span with everything row stores on it: all attributes, resource attributes
// and events.
func NewSpan(traceID string, row *StorableSpan) *Span {
	span := &Span{
		SpanID:             row.SpanID,
		TraceID:            traceID,
		ParentSpanID:       row.ParentSpanID,
		Name:               row.Name,
		KindString:         row.SpanKind,
		TimeUnix:           uint64(row.StartTime.UnixMilli()),
		DurationNano:       row.DurationNano,
		HasError:           row.HasError,
		StatusCodeString:   row.StatusCodeString,
		StatusMessage:      row.StatusMessage,
		ResponseStatusCode: row.ResponseStatusCode,
		Resource:           map[string]string{"service.name": row.ServiceName},
		Attributes:         row.Attributes(),
		Events:             row.UnmarshalledEvents(),
		References:         row.UnmarshalledRefs(),
		HTTPMethod:         row.HTTPMethod,
		HTTPURL:            row.HTTPURL,
		HTTPHost:           row.HTTPHost,
		ExternalHTTPMethod: row.ExternalHTTPMethod,
		ExternalHTTPURL:    row.ExternalHTTPURL,
		DBName:             row.DBName,
		DBOperation:        row.DBOperation,
		TraceState:         row.TraceState,
		Scope:              NewScope(row.Scope.Flatten()),
	}
	maps.Copy(span.Resource, row.ResourcesString)
	return span
}

type SameNameSiblingStats struct {
	SpanCount      uint64 `json:"spanCount" required:"true" description:"This span included."`
	OwnTimeNano    uint64 `json:"ownTimeNano" required:"true"`
	ErrorSpanCount uint64 `json:"errorSpanCount" required:"true"`
}

// SpanTreeStats holds what the shape of the trace says about one span. It is computed, never stored.
type SpanTreeStats struct {
	Level              uint32                `json:"level" required:"true" description:"0 for a root."`
	ChildCount         uint32                `json:"childCount" required:"true"`
	SubtreeSpanCount   uint32                `json:"subtreeSpanCount" required:"true" description:"Spans below this one, at any depth."`
	OwnTimeNano        uint64                `json:"ownTimeNano" required:"true" description:"Duration minus the time its children cover."`
	ErrorAncestorCount uint32                `json:"errorAncestorCount" required:"true" description:"Ancestors marked as errors in an unbroken run up from the parent: how far an error spread."`
	SameNameSiblings   *SameNameSiblingStats `json:"sameNameSiblings,omitempty" description:"Totals for the spans with this span's name and parent. Omitted when it has none."`
}

type SpanTextMatch struct {
	Field   string `json:"field" required:"true" description:"name, status_message, attributes.<name>, resource.<name> or events[<index>]."`
	Snippet string `json:"snippet" required:"true" description:"About 40 characters on each side of the word."`
}

// SpanItem is an item of every span list: a span, with what the trace says about it.
type SpanItem struct {
	Span                Span                `json:"span" required:"true"`
	TreeStats           SpanTreeStats       `json:"treeStats" required:"true"`
	UnmarkedFailureKind UnmarkedFailureKind `json:"unmarkedFailureKind,omitempty" description:"Why the span is an unmarked failure. Omitted for other spans."`
	Matches             []SpanTextMatch     `json:"matches,omitempty" nullable:"false" description:"Where the query's search() text was found, up to three places. Omitted when the query has no search()."`
}

type SpanList struct {
	Total    uint64     `json:"total" required:"true" description:"Matching spans across all pages."`
	Items    []SpanItem `json:"items" required:"true" nullable:"false"`
	Warnings []string   `json:"warnings,omitempty" nullable:"false" description:"Why the result may be incomplete, for example an unknown query key or a selected field no returned span has."`
}
