package impltracedetail

import (
	"context"
	"database/sql"
	"fmt"
	"slices"
	"strings"
	"time"

	sqlbuilder "github.com/huandu/go-sqlbuilder"

	"github.com/SigNoz/signoz/pkg/clickhousesql"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/flagger"
	"github.com/SigNoz/signoz/pkg/querybuilder"
	"github.com/SigNoz/signoz/pkg/telemetryschema/tracestelemetryschema"
	"github.com/SigNoz/signoz/pkg/telemetrystore"
	"github.com/SigNoz/signoz/pkg/types/aiobservabilitytypes"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/spantypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

const colServiceName = `resource_string_service$$$$name` // $ gets escaped so $$$$ converts to $$.

// The collector marks an exception event with isError when it writes the span.
const colHasExceptionEvent = `(NOT has_error AND arrayExists(e -> position(e, '"isError":true') > 0, events)) AS has_exception_event`

// The collector writes a span link as a FOLLOWS_FROM reference; the parent is a CHILD_OF one.
const colHasLink = `(position(links, '"refType":"FOLLOWS_FROM"') > 0) AS has_link`

// jsonTextEscaper writes a word the way ClickHouse writes it inside JSON text.
var jsonTextEscaper = strings.NewReplacer(`\`, `\\`, `"`, `\"`, "\n", `\n`, "\r", `\r`, "\t", `\t`, "\b", `\b`, "\f", `\f`)

var genAIUsageValues = []struct{ key, alias string }{
	{aiobservabilitytypes.GenAIUsageInputTokens, "input_tokens_value"},
	{aiobservabilitytypes.GenAIUsageOutputTokens, "output_tokens_value"},
	{aiobservabilitytypes.GenAIUsageCacheReadInputTokens, "cache_read_tokens_value"},
	{aiobservabilitytypes.GenAIUsageCacheCreationInputTokens, "cache_write_tokens_value"},
	{aiobservabilitytypes.GenAIUsageReasoningOutputTokens, "reasoning_tokens_value"},
	{aiobservabilitytypes.SignozGenAITotalCost, "total_cost_value"},
}

// storableSpanColumns are the columns a waterfall span scans. A row's legacy maps are blanked when its
// JSON holds the attributes.
var storableSpanColumns = []string{
	"DISTINCT ON (span_id) timestamp", "duration_nano", "span_id", "has_error", "kind",
	colServiceName, "name", "attributes", "resources_string", "scope",
	"if(notEmpty(attributes), map(), attributes_string) AS attributes_string",
	"if(notEmpty(attributes), map(), attributes_number) AS attributes_number",
	"if(notEmpty(attributes), map(), attributes_bool) AS attributes_bool",
	"events", "status_message", "status_code_string", "kind_string", "parent_span_id",
	"flags", "is_remote", "trace_state", "status_code",
	"db_name", "db_operation", "http_method", "http_url", "http_host",
	"external_http_method", "external_http_url", "response_status_code", "links as references",
}

func buildFieldExpr(fieldKey telemetrytypes.TelemetryFieldKey) (string, error) {
	switch fieldKey.FieldContext {
	case telemetrytypes.FieldContextResource:
		// String cast required — Variant/Dynamic is rejected by GROUP BY.
		return sqlbuilder.Escape(fmt.Sprintf("resource.%s::String", clickhousesql.Identifier(fieldKey.Name))), nil
	}
	return "", errors.NewInvalidInputf(errors.CodeInvalidInput, "unsupported field context: %v", fieldKey.FieldContext)
}

type spanCountRow struct {
	FieldValue string `ch:"field_value"`
	Count      uint64 `ch:"count"`
}

type spanDurationRow struct {
	FieldValue string `ch:"field_value"`
	TotalNs    uint64 `ch:"total_ns"`
}

type spanIDRow struct {
	SpanID string `ch:"span_id"`
}

type traceStore struct {
	telemetryStore telemetrystore.TelemetryStore
	metadataStore  telemetrytypes.MetadataStore
	storage        qbtypes.Storage
	flagger        flagger.Flagger
}

func NewTraceStore(ts telemetrystore.TelemetryStore, metadataStore telemetrytypes.MetadataStore, schemaMetadataStore telemetrytypes.SchemaMetadataStore, fl flagger.Flagger) *traceStore {
	return &traceStore{
		telemetryStore: ts,
		metadataStore:  metadataStore,
		storage:        tracestelemetryschema.NewStorage(schemaMetadataStore),
		flagger:        fl,
	}
}

func (store *traceStore) GetTraceBounds(ctx context.Context, traceID string) (*spantypes.TraceBounds, error) {
	sb := sqlbuilder.NewSelectBuilder()
	sb.Select("trace_id", "min(start) AS start", "max(end) AS end", "sum(num_spans) AS num_spans")
	sb.From(fmt.Sprintf("%s.%s", spantypes.TraceDB, spantypes.TraceSummaryTable))
	sb.Where(sb.E("trace_id", traceID))
	sb.GroupBy("trace_id")
	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)

	var bounds spantypes.TraceBounds
	err := store.telemetryStore.ClickhouseDB().QueryRow(ctx, query, args...).Scan(
		&bounds.TraceID, &bounds.Start, &bounds.End, &bounds.NumSpans,
	)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, spantypes.ErrTraceNotFound
		}
		return nil, errors.WrapInternalf(err, errors.CodeInternal, "error querying trace bounds")
	}
	return &bounds, nil
}

func (store *traceStore) GetTraceStats(ctx context.Context, orgID valuer.UUID, traceID string, bounds *spantypes.TraceBounds) (*spantypes.TraceStats, error) {
	table := fmt.Sprintf("%s.%s", spantypes.TraceDB, spantypes.TraceTable)
	spans := sqlbuilder.NewSelectBuilder()

	genAIColumns, err := store.genAISpanColumns(ctx, orgID, bounds, spans)
	if err != nil {
		return nil, err
	}

	// Spans whose parent is absent from the trace; these also count as roots and surface as "Missing Span".
	ids := sqlbuilder.NewSelectBuilder()
	ids.Select("span_id")
	ids.From(table)
	ids.Where(
		ids.E("trace_id", traceID),
		ids.GE("ts_bucket_start", bounds.Start.Unix()-1800),
		ids.LE("ts_bucket_start", bounds.End.Unix()),
	)
	missingParent := fmt.Sprintf("parent_span_id <> '' AND parent_span_id GLOBAL NOT IN (%s)", spans.Var(ids))

	spans.Select(
		"toUnixTimestamp64Nano(timestamp) AS span_start_ns",
		"span_start_ns + duration_nano AS span_end_ns",
		"span_id",
		"has_error",
		"("+missingParent+") AS has_missing_parent",
		"(parent_span_id = '' OR has_missing_parent) AS is_root",
		"if(parent_span_id = '', name, 'Missing Span') AS root_name",
		"if(parent_span_id = '', "+colServiceName+", '') AS root_service",
		"if(parent_span_id = '', response_status_code, '') AS root_status_code",
	)

	spans.SelectMore(genAIColumns...)
	spans.From(table)
	spans.Where(
		spans.E("trace_id", traceID),
		spans.GE("ts_bucket_start", bounds.Start.Unix()-1800),
		spans.LE("ts_bucket_start", bounds.End.Unix()),
	)
	// A span can be ingested more than once; keep one row per span_id.
	spans.SQL("LIMIT 1 BY span_id")

	sb := sqlbuilder.NewSelectBuilder()
	sb.Select(
		"toUInt64(min(span_start_ns)) AS start_ns",
		"toUInt64(max(span_end_ns)) AS end_ns",
		"count() AS total_spans",
		"countIf(has_error) AS total_error_spans",
		"countIf(has_missing_parent) > 0 AS has_missing_spans",
		"argMinIf(root_service, (span_start_ns, root_name), is_root) AS root_service_name",
		"argMinIf(root_name, (span_start_ns, root_name), is_root) AS root_entry_point",
		"argMinIf(root_status_code, (span_start_ns, root_name), is_root) AS root_span_status_code",
		"countIf(is_gen_ai) AS gen_ai_span_count",
		"countIf(is_llm_call) AS llm_call_count",
		"countIf(is_tool_call) AS tool_call_count",
		"toUInt64(coalesce(sum(input_tokens_value), 0)) AS input_tokens",
		"toUInt64(coalesce(sum(output_tokens_value), 0)) AS output_tokens",
		"toUInt64(coalesce(sum(cache_read_tokens_value), 0)) AS cache_read_tokens",
		"toUInt64(coalesce(sum(cache_write_tokens_value), 0)) AS cache_write_tokens",
		"toUInt64(coalesce(sum(reasoning_tokens_value), 0)) AS reasoning_tokens",
		"sum(total_cost_value) AS total_cost",
	)
	sb.From(sb.BuilderAs(spans, "spans"))
	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)

	var stats spantypes.TraceStats
	err = store.telemetryStore.ClickhouseDB().QueryRow(ctx, query, args...).Scan(
		&stats.StartNs, &stats.EndNs, &stats.TotalSpans, &stats.TotalErrorSpans, &stats.HasMissingSpans,
		&stats.RootServiceName, &stats.RootEntryPoint, &stats.RootSpanStatusCode, &stats.GenAISpanCount, &stats.LLMCallCount, &stats.ToolCallCount,
		&stats.Tokens.Input, &stats.Tokens.Output, &stats.Tokens.CacheRead, &stats.Tokens.CacheWrite, &stats.Tokens.Reasoning,
		&stats.TotalCost,
	)
	if err != nil {
		return nil, errors.WrapInternalf(err, errors.CodeInternal, "error querying trace stats")
	}
	return &stats, nil
}

// genAISpanColumns returns the gen_ai columns aggregated per span, resolved across attribute evolutions.
func (store *traceStore) genAISpanColumns(ctx context.Context, orgID valuer.UUID, bounds *spantypes.TraceBounds, sb *sqlbuilder.SelectBuilder) ([]string, error) {
	names := slices.Clone(aiobservabilitytypes.GenAISpanGateKeys)
	for _, value := range genAIUsageValues {
		names = append(names, value.key)
	}
	keys, err := store.genAIFieldKeys(ctx, orgID, names)
	if err != nil {
		return nil, err
	}

	q := querybuilder.NewQueryInfo(ctx, orgID, store.flagger, telemetrytypes.SignalTraces, nil, uint64(bounds.Start.UnixNano()), uint64(bounds.End.UnixNano()))
	isGenAI, err := store.anyExistsCondition(ctx, q, aiobservabilitytypes.GenAISpanGateKeys, keys, sb)
	if err != nil {
		return nil, err
	}
	isLLMCall, err := store.anyExistsCondition(ctx, q, []string{aiobservabilitytypes.GenAIRequestModel}, keys, sb)
	if err != nil {
		return nil, err
	}
	isToolCall, err := store.anyExistsCondition(ctx, q, []string{aiobservabilitytypes.GenAIToolName}, keys, sb)
	if err != nil {
		return nil, err
	}
	usageColumns, err := store.genAIUsageColumns(ctx, q, keys)
	if err != nil {
		return nil, err
	}
	return append([]string{isGenAI + " AS is_gen_ai", isLLMCall + " AS is_llm_call", isToolCall + " AS is_tool_call"}, usageColumns...), nil
}

// genAIUsageColumns returns the token and cost columns of a span, resolved across attribute evolutions.
func (store *traceStore) genAIUsageColumns(ctx context.Context, q qbtypes.QueryInfo, keys map[string][]*telemetrytypes.TelemetryFieldKey) ([]string, error) {
	columns := make([]string, 0, len(genAIUsageValues))
	for _, value := range genAIUsageValues {
		// lookup by number, the type metadata stores numeric attributes under; float64 is only the output cast
		// fixed gen_ai keys that many traces lack, so a not-found warning means nothing here
		expr, _, err := querybuilder.ResolveColumn(ctx, q, store.storage, attributeKey(value.key, telemetrytypes.FieldDataTypeNumber), telemetrytypes.FieldDataTypeFloat64, keys)
		if err != nil {
			return nil, err
		}
		// a materialized column name carries `$$`, which Build would otherwise unescape
		columns = append(columns, sqlbuilder.Escape(expr)+" AS "+value.alias)
	}
	return columns, nil
}

func (store *traceStore) GetTraceSpans(ctx context.Context, traceID string, bounds *spantypes.TraceBounds) ([]spantypes.StorableSpan, error) {
	sb := selectStorableSpans()
	sb.Where(
		sb.E("trace_id", traceID),
		sb.GE("ts_bucket_start", bounds.Start.Unix()-1800),
		sb.LE("ts_bucket_start", bounds.End.Unix()),
	)
	sb.OrderByAsc("timestamp")
	sb.OrderByAsc("name")
	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)

	var spans []spantypes.StorableSpan
	if err := store.telemetryStore.ClickhouseDB().Select(ctx, &spans, query, args...); err != nil {
		return nil, errors.WrapInternalf(err, errors.CodeInternal, "error querying trace spans")
	}
	return spans, nil
}

func (store *traceStore) GetMinimalSpans(ctx context.Context, traceID string, start, end time.Time) ([]spantypes.MinimalSpan, error) {
	sb := sqlbuilder.NewSelectBuilder()
	sb.Select(
		"DISTINCT ON (span_id) span_id",
		"parent_span_id", "timestamp", "duration_nano", "has_error",
		colServiceName,
	)
	sb.From(fmt.Sprintf("%s.%s", spantypes.TraceDB, spantypes.TraceTable))
	sb.Where(
		sb.E("trace_id", traceID),
		sb.GE("ts_bucket_start", start.Unix()-1800),
		sb.LE("ts_bucket_start", end.Unix()),
	)
	sb.OrderByAsc("timestamp")
	sb.OrderByAsc("name")
	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)

	var spans []spantypes.MinimalSpan
	if err := store.telemetryStore.ClickhouseDB().Select(ctx, &spans, query, args...); err != nil {
		return nil, errors.WrapInternalf(err, errors.CodeInternal, "error querying minimal spans")
	}
	return spans, nil
}

func (store *traceStore) GetTraceSpansByIDs(ctx context.Context, traceID string, start, end time.Time, spanIDs []string) ([]spantypes.StorableSpan, error) {
	if len(spanIDs) == 0 {
		return []spantypes.StorableSpan{}, nil
	}
	sb := selectStorableSpans()
	ids := make([]any, len(spanIDs))
	for i, id := range spanIDs {
		ids[i] = id
	}
	sb.Where(
		sb.E("trace_id", traceID),
		sb.In("span_id", ids...),
		sb.GE("ts_bucket_start", start.Unix()-1800),
		sb.LE("ts_bucket_start", end.Unix()),
	)
	sb.OrderByAsc("timestamp")
	sb.OrderByAsc("name")
	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)

	var spans []spantypes.StorableSpan
	if err := store.telemetryStore.ClickhouseDB().Select(ctx, &spans, query, args...); err != nil {
		return nil, errors.WrapInternalf(err, errors.CodeInternal, "error querying trace spans by IDs")
	}
	return spans, nil
}

// selectStorableSpans reads the JSON attributes column alongside the legacy maps.
func selectStorableSpans() *sqlbuilder.SelectBuilder {
	sb := sqlbuilder.NewSelectBuilder()
	sb.Select(storableSpanColumns...)
	sb.From(fmt.Sprintf("%s.%s", spantypes.TraceDB, spantypes.TraceTable))
	return sb
}

func (store *traceStore) GetThreadSpans(ctx context.Context, orgID valuer.UUID, traceID string, bounds *spantypes.TraceBounds, page spantypes.ThreadPage) ([]spantypes.StorableSpan, error) {
	q := querybuilder.NewQueryInfo(ctx, orgID, store.flagger, telemetrytypes.SignalTraces, nil, uint64(bounds.Start.UnixNano()), uint64(bounds.End.UnixNano()))
	sb := sqlbuilder.NewSelectBuilder()
	sb.Select(
		"DISTINCT ON (span_id) timestamp", "duration_nano", "span_id", "parent_span_id", "has_error", "name", "kind_string",
		"status_code_string", "status_message", "resources_string",
		"attributes", "attributes_string", "attributes_number", "attributes_bool",
		"events", "links as references",
	)
	sb.From(fmt.Sprintf("%s.%s", spantypes.TraceDB, spantypes.TraceTable))
	keys, err := store.genAIFieldKeys(ctx, orgID, aiobservabilitytypes.GenAISpanGateKeys)
	if err != nil {
		return nil, err
	}
	isThreadSpan, err := store.anyExistsCondition(ctx, q, aiobservabilitytypes.GenAISpanGateKeys, keys, sb)
	if err != nil {
		return nil, err
	}
	sb.Where(
		sb.E("trace_id", traceID),
		sb.GE("ts_bucket_start", bounds.Start.Unix()-1800),
		sb.LE("ts_bucket_start", bounds.End.Unix()),
		isThreadSpan,
	)
	if cursor := page.Cursor; cursor != nil {
		// ClickHouse can't use an index for a tuple comparison, so the separate timestamp and
		// ts_bucket_start bounds are what skip the data on the far side of the cursor.
		key := "(toUnixTimestamp64Nano(timestamp), span_id)"
		bucket := int64(cursor.TimeUnixNano / uint64(time.Second))
		timestamp := fmt.Sprintf("fromUnixTimestamp64Nano(toInt64(%s))", sb.Var(cursor.TimeUnixNano))
		tuple := sqlbuilder.Tuple(cursor.TimeUnixNano, cursor.SpanID)
		switch page.From {
		case spantypes.ThreadBefore:
			sb.Where(sb.LE("ts_bucket_start", bucket), "timestamp <= "+timestamp, sb.LT(key, tuple))
		case spantypes.ThreadAt:
			sb.Where(sb.GE("ts_bucket_start", bucket-1800), "timestamp >= "+timestamp, sb.GE(key, tuple))
		default:
			sb.Where(sb.GE("ts_bucket_start", bucket-1800), "timestamp >= "+timestamp, sb.GT(key, tuple))
		}
	}
	// span_id breaks timestamp ties so the order matches the cursor key; otherwise tied spans
	// can be skipped or repeated across pages.
	if page.From == spantypes.ThreadBefore {
		sb.OrderByDesc("timestamp")
		sb.OrderByDesc("span_id")
	} else {
		sb.OrderByAsc("timestamp")
		sb.OrderByAsc("span_id")
	}
	sb.Limit(page.Limit)
	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)

	var spans []spantypes.StorableSpan
	if err := store.telemetryStore.ClickhouseDB().Select(ctx, &spans, query, args...); err != nil {
		return nil, errors.WrapInternalf(err, errors.CodeInternal, "error querying thread spans")
	}
	return spans, nil
}

func (store *traceStore) GetThreadCursor(ctx context.Context, traceID string, bounds *spantypes.TraceBounds, spanID string) (*spantypes.ThreadCursor, error) {
	sb := sqlbuilder.NewSelectBuilder()
	sb.Select("toUnixTimestamp64Nano(timestamp)")
	sb.From(fmt.Sprintf("%s.%s", spantypes.TraceDB, spantypes.TraceTable))
	sb.Where(
		sb.E("trace_id", traceID),
		sb.GE("ts_bucket_start", bounds.Start.Unix()-1800),
		sb.LE("ts_bucket_start", bounds.End.Unix()),
		sb.E("span_id", spanID),
	)
	sb.Limit(1)
	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)

	var timeUnixNano int64
	if err := store.telemetryStore.ClickhouseDB().QueryRow(ctx, query, args...).Scan(&timeUnixNano); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, errors.NewNotFoundf(spantypes.ErrCodeThreadSpanNotFound, "span %s not found in trace %s", spanID, traceID)
		}
		return nil, errors.WrapInternalf(err, errors.CodeInternal, "error querying thread span")
	}
	return &spantypes.ThreadCursor{TimeUnixNano: uint64(timeUnixNano), SpanID: spanID}, nil
}

func (store *traceStore) GetFlamegraphSpans(ctx context.Context, traceID string, start, end time.Time, spanIDs []string) ([]spantypes.StorableSpan, error) {
	sb := sqlbuilder.NewSelectBuilder()
	sb.Select(
		"span_id",
		"any(parent_span_id) AS parent_span_id",
		"any(timestamp) AS timestamp",
		"any(duration_nano) AS duration_nano",
		"any(has_error) AS has_error",
		"any(name) AS name",
		"any(events) AS events",
		"any(attributes) AS attributes",
		"if(notEmpty(attributes), map(), any(attributes_string)) AS attributes_string", // `attributes` below resolves to the aggregated alias
		"if(notEmpty(attributes), map(), any(attributes_number)) AS attributes_number",
		"if(notEmpty(attributes), map(), any(attributes_bool)) AS attributes_bool",
		"any(resources_string) AS resources_string",
		"any(scope) AS scope",
	)
	sb.From(fmt.Sprintf("%s.%s", spantypes.TraceDB, spantypes.TraceTable))
	conditions := []string{
		sb.E("trace_id", traceID),
		sb.GE("ts_bucket_start", start.Unix()-1800),
		sb.LE("ts_bucket_start", end.Unix()),
	}
	if len(spanIDs) > 0 {
		ids := make([]any, len(spanIDs))
		for i, id := range spanIDs {
			ids[i] = id
		}
		conditions = append(conditions, sb.In("span_id", ids...))
	}
	sb.Where(conditions...)
	sb.GroupBy("span_id")
	sb.OrderByAsc("timestamp")
	sb.OrderByAsc("name")
	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)

	var spans []spantypes.StorableSpan
	if err := store.telemetryStore.ClickhouseDB().Select(ctx, &spans, query, args...); err != nil {
		return nil, errors.WrapInternalf(err, errors.CodeInternal, "error querying flamegraph spans")
	}
	return spans, nil
}

func (store *traceStore) GetSpanCountByField(ctx context.Context, traceID string, bounds *spantypes.TraceBounds, fieldKey telemetrytypes.TelemetryFieldKey) (map[string]uint64, error) {
	fieldExpr, err := buildFieldExpr(fieldKey)
	if err != nil {
		return nil, err
	}
	sb := sqlbuilder.NewSelectBuilder()
	sb.Select(fieldExpr+" AS field_value", "count(DISTINCT span_id) AS count")
	sb.From(fmt.Sprintf("%s.%s", spantypes.TraceDB, spantypes.TraceTable))
	sb.Where(
		sb.E("trace_id", traceID),
		sb.GE("ts_bucket_start", bounds.Start.Unix()-1800),
		sb.LE("ts_bucket_start", bounds.End.Unix()),
		"notEmpty("+fieldExpr+")",
	)
	sb.GroupBy("field_value")
	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)

	var rows []spanCountRow
	if err := store.telemetryStore.ClickhouseDB().Select(ctx, &rows, query, args...); err != nil {
		return nil, errors.WrapInternalf(err, errors.CodeInternal, "error querying span count by field")
	}
	result := make(map[string]uint64, len(rows))
	for _, r := range rows {
		result[r.FieldValue] = r.Count
	}
	return result, nil
}

func (store *traceStore) GetSpanDurationByField(ctx context.Context, traceID string, bounds *spantypes.TraceBounds, fieldKey telemetrytypes.TelemetryFieldKey) (map[string]uint64, error) {
	fieldExpr, err := buildFieldExpr(fieldKey)
	if err != nil {
		return nil, err
	}

	// CTE 1: all span with start and end timestamps.
	allSpansSB := sqlbuilder.NewSelectBuilder()
	allSpansSB.Select(
		"DISTINCT ON (span_id) "+fieldExpr+" AS field_value",
		"toUnixTimestamp64Nano(timestamp) AS start_ns",
		"start_ns + duration_nano AS end_ns",
	)
	allSpansSB.From(fmt.Sprintf("%s.%s", spantypes.TraceDB, spantypes.TraceTable))
	allSpansSB.Where(
		allSpansSB.E("trace_id", traceID),
		allSpansSB.GE("ts_bucket_start", bounds.Start.Unix()-1800),
		allSpansSB.LE("ts_bucket_start", bounds.End.Unix()),
		"notEmpty(field_value)",
	)
	allSpansSB.OrderByAsc("timestamp")
	allSpansSB.OrderByAsc("name")

	// CTE 2: find max end time of all preceding spans.
	effectiveStartSB := sqlbuilder.NewSelectBuilder()
	effectiveStartSB.Select(
		"field_value", "end_ns",
		"greatest(start_ns, ifNull(max(end_ns) OVER (PARTITION BY field_value ORDER BY start_ns ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), toUInt64(0))) AS effective_start_ns",
	)
	effectiveStartSB.From("all_spans")

	// Final SELECT: each span contributes only the tail past its effective start.
	sb := sqlbuilder.With(
		sqlbuilder.CTEQuery("all_spans").As(allSpansSB),
		sqlbuilder.CTEQuery("effective_start").As(effectiveStartSB),
	).Select(
		"field_value",
		"sum(toUInt64(greatest(end_ns - effective_start_ns, 0))) AS total_ns",
	)
	sb.From("effective_start")
	sb.GroupBy("field_value")

	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
	var rows []spanDurationRow
	if err := store.telemetryStore.ClickhouseDB().Select(ctx, &rows, query, args...); err != nil {
		return nil, errors.WrapInternalf(err, errors.CodeInternal, "error querying span duration by field")
	}
	result := make(map[string]uint64, len(rows))
	for _, r := range rows {
		result[r.FieldValue] = r.TotalNs
	}
	return result, nil
}

func attributeKey(name string, dataType telemetrytypes.FieldDataType) *telemetrytypes.TelemetryFieldKey {
	return &telemetrytypes.TelemetryFieldKey{Name: name, Signal: telemetrytypes.SignalTraces, FieldContext: telemetrytypes.FieldContextAttribute, FieldDataType: dataType}
}

// genAIFieldKeys fetches the metadata keys for the attribute names, expanded across semconv families.
func (store *traceStore) genAIFieldKeys(ctx context.Context, orgID valuer.UUID, names []string) (map[string][]*telemetrytypes.TelemetryFieldKey, error) {
	selectors := make([]*telemetrytypes.FieldKeySelector, 0, len(names))
	for _, name := range names {
		selectors = append(selectors, &telemetrytypes.FieldKeySelector{Name: name, Signal: telemetrytypes.SignalTraces, FieldContext: telemetrytypes.FieldContextAttribute, SelectorMatchType: telemetrytypes.FieldSelectorMatchTypeExact})
	}
	keys, _, err := store.metadataStore.GetKeysMulti(ctx, orgID, querybuilder.ExpandKeySelectorsForFamilies(ctx, orgID, store.flagger, selectors))
	if err != nil {
		return nil, errors.WrapInternalf(err, errors.CodeInternal, "error fetching gen_ai field keys")
	}
	return keys, nil
}

// anyExistsCondition ORs an EXISTS test per attribute name, resolved across attribute evolutions
// and the use_trace_attributes_json flag so the filter reads the same columns the query builder does.
func (store *traceStore) anyExistsCondition(ctx context.Context, q qbtypes.QueryInfo, names []string, keys map[string][]*telemetrytypes.TelemetryFieldKey, sb *sqlbuilder.SelectBuilder) (string, error) {
	conds := make([]string, 0, len(names))
	for _, name := range names {
		keyConds, _, err := querybuilder.Conditions(ctx, q, store.storage, attributeKey(name, telemetrytypes.FieldDataTypeString), qbtypes.FilterOperatorExists, nil, keys, false, sb)
		if err != nil {
			return "", err
		}
		conds = append(conds, keyConds...)
	}
	return sb.Or(conds...), nil
}

func (store *traceStore) GetTraceSkeleton(ctx context.Context, orgID valuer.UUID, traceID string, bounds *spantypes.TraceBounds) (*spantypes.TraceSkeleton, error) {
	names := make([]string, 0, len(genAIUsageValues))
	for _, value := range genAIUsageValues {
		names = append(names, value.key)
	}
	keys, err := store.genAIFieldKeys(ctx, orgID, names)
	if err != nil {
		return nil, err
	}
	q := querybuilder.NewQueryInfo(ctx, orgID, store.flagger, telemetrytypes.SignalTraces, nil, uint64(bounds.Start.UnixNano()), uint64(bounds.End.UnixNano()))
	usageColumns, err := store.genAIUsageColumns(ctx, q, keys)
	if err != nil {
		return nil, err
	}

	sb := sqlbuilder.NewSelectBuilder()
	// Empty for the usual value, one reference to the parent, which the tree rebuilds from the two ids.
	otherReferences := fmt.Sprintf("multiIf(links = concat(%s, trace_id, %s, parent_span_id, %s), '', links = '', '[]', links) AS other_references",
		sb.Var(`[{"traceId":"`), sb.Var(`","spanId":"`), sb.Var(`","refType":"CHILD_OF"}]`))
	sb.Select(
		"DISTINCT ON (span_id) span_id", "parent_span_id", "timestamp", "duration_nano", "has_error",
		"name", colServiceName, "kind_string", "response_status_code", "status_code_string", "status_message",
		colHasExceptionEvent, colHasLink, otherReferences,
	)
	sb.SelectMore(usageColumns...)
	sb.From(fmt.Sprintf("%s.%s", spantypes.TraceDB, spantypes.TraceTable))
	sb.Where(
		sb.E("trace_id", traceID),
		sb.GE("ts_bucket_start", bounds.Start.Unix()-1800),
		sb.LE("ts_bucket_start", bounds.End.Unix()),
	)
	sb.OrderByAsc("timestamp")
	sb.OrderByAsc("name")
	sb.OrderByAsc("span_id")
	query, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)

	rows, err := store.telemetryStore.ClickhouseDB().Query(ctx, query, args...)
	if err != nil {
		return nil, errors.WrapInternalf(err, errors.CodeInternal, "error querying trace skeleton")
	}
	defer rows.Close()

	builder := spantypes.NewTraceSkeletonBuilder(traceID, int(bounds.NumSpans))
	var span spantypes.SkeletonSpan
	// ScanStruct builds a new list of fields for every row; reusing one halves the time on a large trace.
	fields := []any{
		&span.SpanID, &span.ParentSpanID, &span.StartTime, &span.DurationNano, &span.HasError,
		&span.Name, &span.ServiceName, &span.KindString, &span.ResponseStatusCode, &span.StatusCodeString, &span.StatusMessage,
		&span.HasExceptionEvent, &span.HasLink, &span.OtherReferences,
		&span.AIUsage.InputTokens, &span.AIUsage.OutputTokens, &span.AIUsage.CacheReadTokens,
		&span.AIUsage.CacheWriteTokens, &span.AIUsage.ReasoningTokens, &span.AIUsage.Cost,
	}
	spanCount := 0
	for rows.Next() {
		// The builder keeps the usage values of a row, so every row gets its own.
		span.AIUsage = spantypes.AISpanUsage{}
		if err := rows.Scan(fields...); err != nil {
			return nil, errors.WrapInternalf(err, errors.CodeInternal, "error scanning trace skeleton")
		}
		builder.Add(&span)
		spanCount++
	}
	if err := rows.Err(); err != nil {
		return nil, errors.WrapInternalf(err, errors.CodeInternal, "error reading trace skeleton")
	}
	if spanCount == 0 {
		return nil, spantypes.ErrTraceNotFound
	}
	return builder.Build(), nil
}

func (store *traceStore) SearchTraceSpans(ctx context.Context, orgID valuer.UUID, traceID string, bounds *spantypes.TraceBounds, query string) (*spantypes.SpanSearch, error) {
	selectors := querybuilder.QueryStringToKeysSelectors(query)
	for _, selector := range selectors {
		selector.Signal = telemetrytypes.SignalTraces
		selector.SelectorMatchType = telemetrytypes.FieldSelectorMatchTypeExact
	}
	keys, _, err := store.metadataStore.GetKeysMulti(ctx, orgID, querybuilder.ExpandKeySelectorsForFamilies(ctx, orgID, store.flagger, selectors))
	if err != nil {
		return nil, errors.WrapInternalf(err, errors.CodeInternal, "error fetching query field keys")
	}

	search := &spantypes.SpanSearch{}
	sb := sqlbuilder.NewSelectBuilder()
	sb.Select("DISTINCT span_id")
	sb.From(fmt.Sprintf("%s.%s", spantypes.TraceDB, spantypes.TraceTable))
	sb.Where(
		sb.E("trace_id", traceID),
		sb.GE("ts_bucket_start", bounds.Start.Unix()-1800),
		sb.LE("ts_bucket_start", bounds.End.Unix()),
	)
	prepared, err := querybuilder.PrepareWhereClause(query, querybuilder.FilterExprVisitorOpts{
		Context:   ctx,
		Query:     querybuilder.NewQueryInfo(ctx, orgID, store.flagger, telemetrytypes.SignalTraces, nil, uint64(bounds.Start.UnixNano()), uint64(bounds.End.UnixNano())),
		Storage:   store.storage,
		FieldKeys: keys,
		Builder:   sb,
		FullTextCondition: func(sb *sqlbuilder.SelectBuilder, text string) string {
			search.Words = append(search.Words, text)
			return spanTextCondition(sb, text)
		},
	})
	if err != nil {
		return nil, err
	}
	if !prepared.IsEmpty() {
		sb.AddWhereClause(prepared.WhereClause)
	}
	search.Warnings = prepared.Warnings
	stmt, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
	// toJSONString writes a slash as \/ by default, which hides a word such as api/v1.
	stmt += " SETTINGS output_format_json_escape_forward_slashes = 0"

	var rows []spanIDRow
	if err := store.telemetryStore.ClickhouseDB().Select(ctx, &rows, stmt, args...); err != nil {
		return nil, errors.WrapInternalf(err, errors.CodeInternal, "error searching trace spans")
	}
	search.SpanIDs = make([]string, len(rows))
	for i, row := range rows {
		search.SpanIDs[i] = row.SpanID
	}
	return search, nil
}

// spanTextCondition matches text, ignoring case, in the span name, status message, attributes,
// resource attributes and events. Attributes and resource attributes are read from their JSON
// column when it is filled, the legacy maps otherwise.
func spanTextCondition(sb *sqlbuilder.SelectBuilder, text string) string {
	needle := sb.Var(text)
	in := func(haystack string) string {
		return fmt.Sprintf("positionCaseInsensitiveUTF8(%s, %s) > 0", haystack, needle)
	}
	// JSON text holds a quote, a backslash and a line break escaped, so the word is escaped to match.
	jsonNeedle := sb.Var(jsonTextEscaper.Replace(text))
	anyOf := func(array, element string) string {
		return fmt.Sprintf("arrayExists(x -> %s, %s)", in(element), array)
	}
	// A JSON column nests a dotted name, so names are matched as paths and values in the text.
	jsonOrMaps := func(column string, maps ...string) string {
		inText := fmt.Sprintf("positionCaseInsensitiveUTF8(toJSONString(%s), %s) > 0", column, jsonNeedle)
		return fmt.Sprintf("if(notEmpty(%s), %s OR %s, %s)", column, anyOf("JSONAllPaths("+column+")", "x"), inText, strings.Join(maps, " OR "))
	}
	// An event is a JSON string: only its name and attributes are matched, not its timestamp.
	event := fmt.Sprintf(
		"arrayExists(e -> %s OR arrayExists(x -> %s OR %s, JSONExtractKeysAndValues(e, 'attributeMap', 'String')), events)",
		in("JSONExtractString(e, 'name')"), in("x.1"), in("x.2"),
	)
	return "(" + strings.Join([]string{
		in("name"),
		in("status_message"),
		jsonOrMaps(
			"attributes",
			anyOf("mapKeys(attributes_string)", "x"), anyOf("mapValues(attributes_string)", "x"),
			anyOf("mapKeys(attributes_number)", "x"), anyOf("mapValues(attributes_number)", "toString(x)"),
			anyOf("mapKeys(attributes_bool)", "x"), anyOf("mapValues(attributes_bool)", "toString(x)"),
		),
		jsonOrMaps("resource", anyOf("mapKeys(resources_string)", "x"), anyOf("mapValues(resources_string)", "x")),
		event,
	}, " OR ") + ")"
}
