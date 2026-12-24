package scopedtracesstatementbuilder

import (
	"context"
	"fmt"
	"maps"
	"slices"
	"sort"
	"strconv"
	"strings"

	"github.com/huandu/go-sqlbuilder"

	"github.com/SigNoz/signoz/pkg/clickhousesql"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/querybuilder"
	"github.com/SigNoz/signoz/pkg/telemetryschema/tracestelemetryschema"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

// The filter selects traces exactly as the list's matched pass does; the per-trace
// values these aggregations read then cover every in-scope span of a selected trace
// inside the window (and group and bucket), unlike the list's enrichment pass over
// the whole trace.

// Without an explicit aggregateOver, only trace.-prefixed aggregates use the per-trace scan.
func (b *scopedTraceStatementBuilder) buildAggregation(
	ctx context.Context,
	orgID valuer.UUID,
	start, end uint64,
	requestType qbtypes.RequestType,
	query qbtypes.QueryBuilderQuery[qbtypes.TraceAggregation],
	variables map[string]qbtypes.VariableItem,
) (*qbtypes.Statement, error) {
	traceAggs, err := b.classifyAggregations(query)
	if err != nil {
		return nil, err
	}
	if err := b.validateGroupBy(query); err != nil {
		return nil, err
	}
	if len(traceAggs) == 0 {
		return b.buildDelegated(ctx, orgID, start, end, requestType, query, variables)
	}
	return b.buildTraceAggregationQuery(ctx, orgID, querybuilder.ToNanoSecs(start), querybuilder.ToNanoSecs(end), requestType, query, variables, traceAggs)
}

// A nil result delegates the original expressions to the span builder.
func (b *scopedTraceStatementBuilder) classifyAggregations(query qbtypes.QueryBuilderQuery[qbtypes.TraceAggregation]) ([]querybuilder.TraceAggregationExpr, error) {
	traceCols := b.orderableColumnSet()
	var out []querybuilder.TraceAggregationExpr
	var spans, traces, problems []string
	for _, agg := range query.Aggregations {
		ta, isTrace, err := querybuilder.RewriteTraceAggregation(agg.Expression, traceCols, query.AggregateOver)
		if err != nil {
			_, _, message, _, _, _ := errors.Unwrapb(err)
			// Some rewrite errors already name the aggregation.
			if !strings.Contains(message, strconv.Quote(agg.Expression)) {
				message = fmt.Sprintf("aggregation %q: %s", agg.Expression, message)
			}
			problems = append(problems, message)
			continue
		}

		if isTrace {
			out = append(out, ta)
			traces = append(traces, agg.Expression)
		} else {
			spans = append(spans, agg.Expression)
		}
	}

	switch query.AggregateOver {
	case qbtypes.AggregateOverTraces:
		if len(spans) > 0 {
			problems = append(problems, fmt.Sprintf("aggregateOver %q cannot use span aggregations %s", query.AggregateOver, quoteExpressions(spans)))
		}
	case qbtypes.AggregateOverSpans:
		if len(traces) > 0 {
			problems = append(problems, fmt.Sprintf("aggregateOver %q cannot use trace aggregations %s", query.AggregateOver, quoteExpressions(traces)))
		}
	default:
		if len(spans) > 0 && len(traces) > 0 {
			problems = append(problems, fmt.Sprintf("span aggregations %s and trace aggregations %s cannot be mixed in one query", quoteExpressions(spans), quoteExpressions(traces)))
		}
	}

	if len(problems) == 0 {
		return out, nil
	}

	err := errors.NewInvalidInputf(errors.CodeInvalidInput, "query %q has invalid aggregations", query.Name).WithAdditional(problems...)
	if query.AggregateOver != qbtypes.AggregateOverTraces && supportsAggregateOverTraces(query.Aggregations, traceCols) {
		return nil, err.WithSuggestions(`Set spec.aggregateOver to "traces".`)
	}
	if len(spans) > 0 && len(traces) > 0 {
		return nil, err.WithSuggestions("Put span and trace aggregations in separate queries.")
	}
	return nil, err
}

func quoteExpressions(expressions []string) string {
	quoted := make([]string, len(expressions))
	for i, expression := range expressions {
		quoted[i] = strconv.Quote(expression)
	}
	return strings.Join(quoted, ", ")
}

// Only suggest aggregateOver if it fixes every expression, including ratios.
func supportsAggregateOverTraces(aggs []qbtypes.TraceAggregation, traceCols map[string]struct{}) bool {
	for _, agg := range aggs {
		_, isTrace, err := querybuilder.RewriteTraceAggregation(agg.Expression, traceCols, qbtypes.AggregateOverTraces)
		if err != nil || !isTrace {
			return false
		}
	}
	return true
}

// orderableColumnSet is what a trace-level aggregation may use;
// recognising a key as trace-level is aggregateAliasSet's job.
func (b *scopedTraceStatementBuilder) orderableColumnSet() map[string]struct{} {
	set := make(map[string]struct{})
	for _, c := range b.scope.Columns {
		if c.Orderable {
			set[c.Alias] = struct{}{}
		}
	}
	return set
}

// filterableColumnSet is what a trace-level filter predicate may use.
func (b *scopedTraceStatementBuilder) filterableColumnSet() map[string]struct{} {
	set := make(map[string]struct{})
	for _, c := range b.scope.Columns {
		if c.Filterable {
			set[c.Alias] = struct{}{}
		}
	}
	return set
}

// validateGroupBy rejects trace-level columns as group-by keys with a targeted error
// (not the field mapper's generic "field not found"). Order keys need no check here:
// request validation only admits group keys and aggregation aliases/expressions.
func (b *scopedTraceStatementBuilder) validateGroupBy(query qbtypes.QueryBuilderQuery[qbtypes.TraceAggregation]) error {
	// recognition, not permission: a display-only alias must be named here to be rejected
	// rather than reaching the field mapper as a span attribute
	aliases := b.aggregateAliasSet()
	for _, gb := range query.GroupBy {
		key := gb.TelemetryFieldKey
		key.Normalize()
		// a bare name may be a span column sharing the alias (duration_nano, timestamp)
		if key.FieldContext != telemetrytypes.FieldContextTrace {
			continue
		}
		if _, ok := aliases[key.Name]; ok {
			return errors.NewInvalidInputf(errors.CodeInvalidInput,
				"grouping by trace-level aggregate %q is not supported; group by span attributes instead (e.g. service.name)", gb.Name)
		}
	}
	return nil
}

func sortedAliases(set map[string]struct{}) []string {
	out := make([]string, 0, len(set))
	for a := range set {
		out = append(out, a)
	}
	sort.Strings(out)
	return out
}

// ---------------------------------------------------------------------------
// Qualification + per-trace scan
// ---------------------------------------------------------------------------

// buildQualifiedStatement selects the trace ids whose window-clipped aggregates satisfy
// the trace-level filter. The second statement (nil without resource conditions) is the
// __resource_filter CTE the scope's predicate references; the embedder emits it exactly
// once, shared with its own resource filter. start/end are ns; both statements are nil
// when variable resolution dropped every condition.
func (b *scopedTraceStatementBuilder) buildQualifiedStatement(
	ctx context.Context,
	orgID valuer.UUID,
	start, end uint64,
	traceExpr string,
	query qbtypes.QueryBuilderQuery[qbtypes.TraceAggregation],
	variables map[string]qbtypes.VariableItem,
) (*qbtypes.Statement, *qbtypes.Statement, error) {
	keys, err := b.fetchKeys(ctx, orgID)
	if err != nil {
		return nil, nil, err
	}
	sb := sqlbuilder.NewSelectBuilder()
	maskExpr, resolved, err := b.resolveFor(ctx, querybuilder.NewQueryInfo(ctx, orgID, b.fl, telemetrytypes.SignalTraces, nil, start, end), keys, sb, false)
	if err != nil {
		return nil, nil, err
	}
	having, err := b.resolveTraceHaving(ctx, traceExpr, variables, sb)
	if err != nil {
		return nil, nil, err
	}
	if having == nil {
		return nil, nil, nil
	}
	// nil when the filter has no resource-attribute conditions
	resourceStmt, err := b.resourceFilterStmtBuilder.Build(ctx, orgID, start, end, qbtypes.RequestTypeRaw, query, variables)
	if err != nil {
		return nil, nil, err
	}
	var resourcePred string
	if resourceStmt != nil {
		resourcePred = "resource_fingerprint GLOBAL IN (SELECT fingerprint FROM __resource_filter)"
	}
	b.selectTraces(sb, start, end, resolved, having.used, maskExpr, filterParts{having: having}, resourcePred)
	sql, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
	return &qbtypes.Statement{Query: sql, Args: args}, resourceStmt, nil
}

// groupColumn holds a resolved, arg-free span-attribute expression.
type groupColumn struct {
	alias string
	expr  string
}

// groupByColumnAlias prefixes the i-th group-by dimension so the alias cannot shadow the
// span column its expression reads; the querier (stripKeyAlias) strips it back off.
func groupByColumnAlias(i int, name string) string {
	return clickhousesql.Identifier(fmt.Sprintf("__GROUP_BY_KEY_%d_%s", i, name))
}

// orderColumn is the SQL identifier a non-aggregation order key sorts by: the
// positional alias when the key names a group-by dimension, else the key itself.
func orderColumn(orderKey string, groupBy []qbtypes.GroupByKey) string {
	for i := range groupBy {
		if groupBy[i].Name == orderKey {
			return groupByColumnAlias(i, groupBy[i].Name)
		}
	}
	return clickhousesql.Identifier(orderKey)
}

// perTraceScanOpts parametrize one windowed, mask-pruned GROUP BY trace_id scan.
// All expressions are already resolved against the scan's builder.
type perTraceScanOpts struct {
	stepSeconds int64 // >0 → bucket per-trace values by time (ts column)
	groupCols   []groupColumn
	needed      map[string]struct{} // per-trace aliases to select
	qualified   bool                // constrain to __qualified
	limitPred   string              // top-N group prune (GLOBAL IN __limit_cte)
}

func (b *scopedTraceStatementBuilder) buildPerTraceScan(sb *sqlbuilder.SelectBuilder, start, end uint64, resolved []resolvedColumn, maskExpr string, o perTraceScanOpts) (string, []any) {
	startBucket := start/querybuilder.NsToSeconds - querybuilder.BucketAdjustment
	endBucket := end / querybuilder.NsToSeconds

	selects := []string{"trace_id"}
	if o.stepSeconds > 0 {
		selects = append(selects, fmt.Sprintf("toStartOfInterval(timestamp, INTERVAL %d SECOND) AS ts", o.stepSeconds))
	}
	for _, gc := range o.groupCols {
		selects = append(selects, fmt.Sprintf("toString(%s) AS %s", gc.expr, sqlbuilder.Escape(gc.alias)))
	}
	for _, rc := range resolved {
		if _, ok := o.needed[rc.alias]; !ok {
			continue
		}
		selects = append(selects, rc.expr+" AS "+sqlbuilder.Escape(quoteAlias(rc.alias)))
	}
	sb.Select(selects...)
	sb.From(fmt.Sprintf("%s.%s", tracestelemetryschema.DBName, tracestelemetryschema.SpanIndexV3TableName))

	where := []string{
		sb.GE("timestamp", fmt.Sprintf("%d", start)),
		sb.L("timestamp", fmt.Sprintf("%d", end)),
		sb.GE("ts_bucket_start", startBucket),
		sb.LE("ts_bucket_start", endBucket),
		maskExpr,
	}
	if o.qualified {
		where = append(where, "trace_id GLOBAL IN (SELECT trace_id FROM __qualified)")
	}
	if o.limitPred != "" {
		where = append(where, o.limitPred)
	}
	sb.Where(where...)

	groupBy := []string{"trace_id"}
	if o.stepSeconds > 0 {
		groupBy = append(groupBy, "ts")
	}
	for _, gc := range o.groupCols {
		groupBy = append(groupBy, sqlbuilder.Escape(gc.alias))
	}
	sb.GroupBy(groupBy...)
	return sb.BuildWithFlavor(sqlbuilder.ClickHouse)
}

// groupBySelectors are the metadata selectors for the group-by keys, for batching
// into a single GetKeysMulti fetch.
func groupBySelectors(groupBy []qbtypes.GroupByKey) []*telemetrytypes.FieldKeySelector {
	selectors := make([]*telemetrytypes.FieldKeySelector, 0, len(groupBy))
	for i := range groupBy {
		selectors = append(selectors, &telemetrytypes.FieldKeySelector{
			Name:              groupBy[i].Name,
			Signal:            telemetrytypes.SignalTraces,
			FieldContext:      groupBy[i].FieldContext,
			FieldDataType:     groupBy[i].FieldDataType,
			SelectorMatchType: telemetrytypes.FieldSelectorMatchTypeExact,
		})
	}
	return selectors
}

// resolveGroupColumns resolves group-by keys through the storage for selection
// inside the per-trace scan; keys must cover the group-by selectors.
func (b *scopedTraceStatementBuilder) resolveGroupColumns(ctx context.Context, q qbtypes.QueryInfo, groupBy []qbtypes.GroupByKey, keys map[string][]*telemetrytypes.TelemetryFieldKey) ([]groupColumn, []string, error) {
	if len(groupBy) == 0 {
		return nil, nil, nil
	}
	out := make([]groupColumn, 0, len(groupBy))
	var warnings []string
	for i := range groupBy {
		expr, keyWarnings, err := querybuilder.ResolveColumn(ctx, q, b.storage, &groupBy[i].TelemetryFieldKey, telemetrytypes.FieldDataTypeString, keys)
		if err != nil {
			return nil, nil, err
		}
		warnings = append(warnings, keyWarnings...)
		out = append(out, groupColumn{alias: groupByColumnAlias(i, groupBy[i].Name), expr: sqlbuilder.Escape(expr)})
	}
	return out, warnings, nil
}

// ---------------------------------------------------------------------------
// Native trace-domain aggregation query
// ---------------------------------------------------------------------------

// scanContext is one per-scan resolution: the mask and columns resolved against sb.
type scanContext struct {
	sb       *sqlbuilder.SelectBuilder
	maskExpr string
	resolved []resolvedColumn
}

// newScanContext resolves against sb; maskValues limits attribute values to in-scope
// spans, for a scan whose WHERE also admits the spans a filter matches.
func (b *scopedTraceStatementBuilder) newScanContext(ctx context.Context, orgID valuer.UUID, start, end uint64, keys map[string][]*telemetrytypes.TelemetryFieldKey, sb *sqlbuilder.SelectBuilder, maskValues bool) (*scanContext, error) {
	sc := &scanContext{sb: sb}
	var err error
	q := querybuilder.NewQueryInfo(ctx, orgID, b.fl, telemetrytypes.SignalTraces, nil, start, end)
	sc.maskExpr, sc.resolved, err = b.resolveFor(ctx, q, keys, sb, maskValues)
	if err != nil {
		return nil, err
	}
	return sc, nil
}

// buildTraceAggregationQuery aggregates over the per-trace scan: __qualified (the
// traces the filter selects, when there is one) → __scoped_traces → outer
// aggregation. start/end are ns.
func (b *scopedTraceStatementBuilder) buildTraceAggregationQuery(
	ctx context.Context,
	orgID valuer.UUID,
	start, end uint64,
	requestType qbtypes.RequestType,
	query qbtypes.QueryBuilderQuery[qbtypes.TraceAggregation],
	variables map[string]qbtypes.VariableItem,
	traceAggs []querybuilder.TraceAggregationExpr,
) (*qbtypes.Statement, error) {
	var spanExpr string
	var err error
	if query.Filter != nil && strings.TrimSpace(query.Filter.Expression) != "" {
		// the broad set so a condition on a display-only alias still lands in the
		// trace-level part, where resolveTraceHaving rejects it by name
		spanExpr, _, err = querybuilder.SplitFilterForAggregates(query.Filter.Expression, b.aggregateAliasSet())
		if err != nil {
			return nil, err
		}
	}

	spanKeys := spanFilterSelectors(spanExpr)
	keys, err := b.fetchKeys(ctx, orgID, append(spanKeys, groupBySelectors(query.GroupBy)...)...)
	if err != nil {
		return nil, err
	}

	resourceFrag, resourceArgs, resourcePred, err := b.maybeAttachResourceFilter(ctx, orgID, query, start, end, variables)
	if err != nil {
		return nil, err
	}

	var cteFragments []string
	var cteArgs [][]any
	if resourceFrag != "" {
		cteFragments = append(cteFragments, resourceFrag)
		cteArgs = append(cteArgs, resourceArgs)
	}

	groupCols, groupWarnings, err := b.resolveGroupColumns(ctx, querybuilder.NewQueryInfo(ctx, orgID, b.fl, telemetrytypes.SignalTraces, nil, start, end), query.GroupBy, keys)
	if err != nil {
		return nil, err
	}
	groupNames := make([]string, 0, len(groupCols))
	for _, gc := range groupCols {
		groupNames = append(groupNames, sqlbuilder.Escape(gc.alias))
	}

	needed := make(map[string]struct{})
	for _, ta := range traceAggs {
		for a := range ta.Used {
			needed[a] = struct{}{}
		}
	}

	// a window or step under one second would truncate to a zero divisor
	windowSeconds := max((end-start)/querybuilder.NsToSeconds, 1)
	stepSeconds := int64(0)
	rateInterval := windowSeconds
	if requestType == qbtypes.RequestTypeTimeSeries {
		stepSeconds = int64(query.StepInterval.Seconds())
		rateInterval = max(uint64(stepSeconds), 1)
	}

	// query.Having applies to the aggregation results, not to traces
	filterOnly := query
	filterOnly.Having = nil
	selectSB := sqlbuilder.NewSelectBuilder()
	fp, err := b.splitFilter(ctx, orgID, filterOnly, b.aggregateAliasSet(), keys, start, end, variables, selectSB)
	if err != nil {
		return nil, err
	}
	qualified := fp.hasSpanFilter || fp.having != nil || resourcePred != ""
	var ssc *scanContext
	if qualified {
		ssc, err = b.newScanContext(ctx, orgID, start, end, keys, selectSB, fp.hasSpanFilter)
		if err != nil {
			return nil, err
		}
	}
	selected := make(map[string]struct{})
	if fp.having != nil {
		maps.Copy(selected, fp.having.used)
	}

	// Only a resource filter without a trace threshold prunes spans from the
	// selection scan. Counts and rates need just the selected trace IDs.
	prunesResources := resourcePred != "" && fp.having == nil
	singleScan := qualified && stepSeconds == 0 && len(groupCols) == 0 && (!prunesResources || len(needed) == 0)
	if singleScan {
		maps.Copy(selected, needed)
		b.selectTraces(ssc.sb, start, end, ssc.resolved, selected, ssc.maskExpr, fp, resourcePred)
		perTraceSQL, perTraceArgs := ssc.sb.BuildWithFlavor(sqlbuilder.ClickHouse)
		cteFragments = append(cteFragments, fmt.Sprintf("__scoped_traces AS (%s)", perTraceSQL))
		cteArgs = append(cteArgs, perTraceArgs)
	} else {
		if qualified {
			b.selectTraces(ssc.sb, start, end, ssc.resolved, selected, ssc.maskExpr, fp, resourcePred)
			qsql, qargs := ssc.sb.BuildWithFlavor(sqlbuilder.ClickHouse)
			cteFragments = append(cteFragments, fmt.Sprintf("__qualified AS (%s)", qsql))
			cteArgs = append(cteArgs, qargs)
		}

		// grouped, limited time series → rank groups on whole-window per-trace values
		// (exact for non-composable aggregates) and prune the main scan to the top-N.
		limitPred := ""
		if requestType == qbtypes.RequestTypeTimeSeries && query.Limit > 0 && len(groupCols) > 0 {
			tsc, err := b.newScanContext(ctx, orgID, start, end, keys, sqlbuilder.NewSelectBuilder(), false)
			if err != nil {
				return nil, err
			}
			totalSQL, totalArgs := b.buildPerTraceScan(tsc.sb, start, end, tsc.resolved, tsc.maskExpr, perTraceScanOpts{
				groupCols: groupCols,
				needed:    needed,
				qualified: qualified,
			})
			cteFragments = append(cteFragments, fmt.Sprintf("__scoped_traces_total AS (%s)", totalSQL))
			cteArgs = append(cteArgs, totalArgs)

			limitSQL, limitArgs := outerLimitSQL(query, traceAggs, groupNames, windowSeconds)
			cteFragments = append(cteFragments, fmt.Sprintf("__limit_cte AS (%s)", limitSQL))
			cteArgs = append(cteArgs, limitArgs)

			exprs := make([]string, 0, len(groupCols))
			for _, gc := range groupCols {
				exprs = append(exprs, "toString("+gc.expr+")")
			}
			limitPred = fmt.Sprintf("(%s) GLOBAL IN (SELECT %s FROM __limit_cte)",
				strings.Join(exprs, ", "), strings.Join(groupNames, ", "))
		}

		msc, err := b.newScanContext(ctx, orgID, start, end, keys, sqlbuilder.NewSelectBuilder(), false)
		if err != nil {
			return nil, err
		}
		perTraceSQL, perTraceArgs := b.buildPerTraceScan(msc.sb, start, end, msc.resolved, msc.maskExpr, perTraceScanOpts{
			stepSeconds: stepSeconds,
			groupCols:   groupCols,
			needed:      needed,
			qualified:   qualified,
			limitPred:   limitPred,
		})
		cteFragments = append(cteFragments, fmt.Sprintf("__scoped_traces AS (%s)", perTraceSQL))
		cteArgs = append(cteArgs, perTraceArgs)
	}

	// outer aggregation over the per-trace rows
	sb := sqlbuilder.NewSelectBuilder()
	selects := []string{}
	if stepSeconds > 0 {
		selects = append(selects, "ts")
	}
	selects = append(selects, groupNames...)
	for i, ta := range traceAggs {
		selects = append(selects, fmt.Sprintf("%s AS __result_%d", sqlbuilder.Escape(ta.Rendered(rateInterval)), i))
	}
	sb.Select(selects...)
	sb.From("__scoped_traces")

	groupBys := []string{}
	if stepSeconds > 0 {
		groupBys = append(groupBys, "ts")
	}
	groupBys = append(groupBys, groupNames...)
	if len(groupBys) > 0 {
		sb.GroupBy(groupBys...)
	}

	if query.Having != nil && strings.TrimSpace(query.Having.Expression) != "" {
		rewritten, err := querybuilder.NewHavingExpressionRewriter().RewriteForTraces(query.Having.Expression, query.Aggregations)
		if err != nil {
			return nil, err
		}
		sb.Having(sqlbuilder.Escape(rewritten))
	}

	if requestType == qbtypes.RequestTypeTimeSeries {
		if len(query.Order) != 0 {
			for _, orderBy := range query.ResolvedOrder() {
				if !orderBy.IsAggregation {
					sb.OrderBy(fmt.Sprintf("%s %s", sqlbuilder.Escape(orderColumn(orderBy.Key.Name, query.GroupBy)), orderBy.Direction.StringValue()))
				}
			}
			sb.OrderBy("ts desc")
		}
	} else {
		for _, orderBy := range query.ResolvedOrder() {
			if orderBy.IsAggregation {
				sb.OrderBy(fmt.Sprintf("__result_%d %s", orderBy.AggregationIndex, orderBy.Direction.StringValue()))
			} else {
				sb.OrderBy(fmt.Sprintf("%s %s", sqlbuilder.Escape(orderColumn(orderBy.Key.Name, query.GroupBy)), orderBy.Direction.StringValue()))
			}
		}
		if len(query.Order) == 0 {
			sb.OrderBy("__result_0 DESC")
		}
		if query.Limit > 0 {
			sb.Limit(query.Limit)
		}
		if query.Offset > 0 {
			sb.Offset(query.Offset)
		}
	}

	mainSQL, mainArgs := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
	finalSQL := querybuilder.CombineCTEs(cteFragments) + mainSQL + " SETTINGS distributed_product_mode='allow', max_memory_usage=10000000000"
	finalArgs := querybuilder.PrependArgs(cteArgs, mainArgs)
	// ClickHouse can build a Bloom filter per ID in the GLOBAL IN set. Skip
	// that work only on two-pass aggregations, retaining index pruning for
	// explicit trace ID filters and other columns such as resource fingerprints.
	hasTraceIDFilter := fp.hasSpanFilter && slices.ContainsFunc(spanKeys, isTraceIDSelector)
	if qualified && !singleScan && !hasTraceIDFilter {
		finalSQL += ", ignore_data_skipping_indices=?"
		finalArgs = append(finalArgs, b.ignoredIndicesForTraceSet)
	}

	return &qbtypes.Statement{
		Query:          finalSQL,
		Args:           finalArgs,
		Warnings:       append(fp.warnings, groupWarnings...),
		WarningsDocURL: fp.warningsURL,
	}, nil
}

func isTraceIDSelector(key *telemetrytypes.FieldKeySelector) bool {
	if key.FieldContext != telemetrytypes.FieldContextUnspecified && key.FieldContext != telemetrytypes.FieldContextSpan {
		return false
	}
	return strings.EqualFold(key.Name, "trace_id") || strings.EqualFold(key.Name, "traceID")
}

// withTraceIDIndex adds the index to the operator's existing ignore list.
func withTraceIDIndex(configured string) string {
	const index = "idx_trace_id"
	trimmed := strings.TrimRight(strings.TrimSpace(configured), ", ")
	if trimmed == "" {
		return index
	}
	for name := range strings.SplitSeq(configured, ",") {
		if strings.TrimSpace(name) == index {
			return configured
		}
	}
	return trimmed + "," + index
}

// outerLimitSQL ranks groups on whole-window per-trace values, so a non-composable
// aggregate (avg) ranks exactly rather than over bucketed rows.
func outerLimitSQL(query qbtypes.QueryBuilderQuery[qbtypes.TraceAggregation], traceAggs []querybuilder.TraceAggregationExpr, groupNames []string, windowSeconds uint64) (string, []any) {
	sb := sqlbuilder.NewSelectBuilder()
	selects := append([]string{}, groupNames...)
	for i, ta := range traceAggs {
		selects = append(selects, fmt.Sprintf("%s AS __result_%d", sqlbuilder.Escape(ta.Rendered(windowSeconds)), i))
	}
	sb.Select(selects...)
	sb.From("__scoped_traces_total")
	// GLOBAL IN cannot match NULL keys. Exclude them before they take a top-N slot.
	for _, name := range groupNames {
		sb.Where(name + " IS NOT NULL")
	}
	sb.GroupBy(groupNames...)
	for _, orderBy := range query.ResolvedOrder() {
		if orderBy.IsAggregation {
			sb.OrderBy(fmt.Sprintf("__result_%d %s", orderBy.AggregationIndex, orderBy.Direction.StringValue()))
		} else {
			sb.OrderBy(fmt.Sprintf("%s %s", sqlbuilder.Escape(orderColumn(orderBy.Key.Name, query.GroupBy)), orderBy.Direction.StringValue()))
		}
	}
	if len(query.Order) == 0 {
		sb.OrderBy("__result_0 DESC")
	}
	sb.Limit(query.Limit)
	if query.Offset > 0 {
		sb.Offset(query.Offset)
	}
	return sb.BuildWithFlavor(sqlbuilder.ClickHouse)
}
