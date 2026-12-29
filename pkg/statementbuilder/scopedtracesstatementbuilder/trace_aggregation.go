package scopedtracesstatementbuilder

import (
	"context"
	"fmt"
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

// The per-trace values these aggregations read are window-clipped and span-filtered,
// unlike the list's enrichment pass over every span of the whole trace, so the same
// column reads differently in each.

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
	maskExpr, resolved, err := b.resolveFor(ctx, querybuilder.NewQueryInfo(ctx, orgID, b.fl, telemetrytypes.SignalTraces, nil, start, end), keys, sb)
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
	sql, args := b.buildPerTraceScan(sb, start, end, resolved, maskExpr, perTraceScanOpts{
		needed:       having.used,
		havingPred:   having.pred,
		resourcePred: resourcePred,
	})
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

type rankedGroups struct {
	order      []qbtypes.ResolvedOrderBy
	groups     []qbtypes.GroupByKey
	groupExprs []string
	limitKeys  []string
}

// perTraceScanOpts parametrize one windowed, mask-pruned GROUP BY trace_id scan.
// All expressions are already resolved against the scan's builder.
type perTraceScanOpts struct {
	stepSeconds  int64 // >0 → bucket per-trace values by time (ts column)
	groupCols    []groupColumn
	needed       map[string]struct{} // per-trace aliases to select
	spanPred     string              // resolved span-level filter, ANDed per span
	resourcePred string              // resource-fingerprint prune (CTE reference or inline subquery)
	qualified    bool                // constrain to __qualified
	ranked       *rankedGroups       // top-N group prune, carrying each group's rank from __limit_cte
	havingPred   string              // resolved HAVING predicate over the selected aliases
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
	if strings.TrimSpace(o.spanPred) != "" {
		where = append(where, o.spanPred)
	}
	if o.resourcePred != "" {
		where = append(where, o.resourcePred)
	}
	if o.qualified {
		where = append(where, "trace_id GLOBAL IN (SELECT trace_id FROM __qualified)")
	}
	if o.ranked != nil {
		querybuilder.JoinRankedGroups(sb, o.ranked.order, o.ranked.groups, o.ranked.groupExprs, o.ranked.limitKeys)
		sb.SelectMore("min(__page.__rank) AS __group_rank")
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
	if strings.TrimSpace(o.havingPred) != "" {
		sb.Having(o.havingPred)
	}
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

// scanContext is one per-scan resolution: a fresh builder with the mask, columns,
// span predicate, and optionally the trace-level HAVING resolved against it.
type scanContext struct {
	sb       *sqlbuilder.SelectBuilder
	maskExpr string
	resolved []resolvedColumn
	spanPred string
	having   *traceHaving
	warnings []string
	warnURL  string
}

func (b *scopedTraceStatementBuilder) newScanContext(
	ctx context.Context,
	orgID valuer.UUID,
	start, end uint64,
	keys map[string][]*telemetrytypes.TelemetryFieldKey,
	spanExpr, traceExpr string,
	variables map[string]qbtypes.VariableItem,
) (*scanContext, error) {
	sc := &scanContext{sb: sqlbuilder.NewSelectBuilder()}
	var err error
	q := querybuilder.NewQueryInfo(ctx, orgID, b.fl, telemetrytypes.SignalTraces, nil, start, end)
	sc.maskExpr, sc.resolved, err = b.resolveFor(ctx, q, keys, sc.sb)
	if err != nil {
		return nil, err
	}
	if strings.TrimSpace(spanExpr) != "" {
		pred, warns, url, err := b.resolveSpanPredicate(ctx, q, spanExpr, keys, variables, sc.sb)
		if err != nil {
			return nil, err
		}
		sc.spanPred, sc.warnings, sc.warnURL = pred, warns, url
	}
	if strings.TrimSpace(traceExpr) != "" {
		sc.having, err = b.resolveTraceHaving(ctx, traceExpr, variables, sc.sb)
		if err != nil {
			return nil, err
		}
	}
	return sc, nil
}

// buildTraceAggregationQuery aggregates over the per-trace scan: __qualified (when the
// filter has a trace-level part) → __scoped_traces → outer aggregation. start/end are ns.
func (b *scopedTraceStatementBuilder) buildTraceAggregationQuery(
	ctx context.Context,
	orgID valuer.UUID,
	start, end uint64,
	requestType qbtypes.RequestType,
	query qbtypes.QueryBuilderQuery[qbtypes.TraceAggregation],
	variables map[string]qbtypes.VariableItem,
	traceAggs []querybuilder.TraceAggregationExpr,
) (*qbtypes.Statement, error) {
	var spanExpr, traceExpr string
	var err error
	if query.Filter != nil && strings.TrimSpace(query.Filter.Expression) != "" {
		// the broad set so a condition on a display-only alias still lands in the
		// trace-level part, where resolveTraceHaving rejects it by name
		spanExpr, traceExpr, err = querybuilder.SplitFilterForAggregates(query.Filter.Expression, b.aggregateAliasSet())
		if err != nil {
			return nil, err
		}
	}

	keys, err := b.fetchKeys(ctx, orgID, append(spanFilterSelectors(spanExpr), groupBySelectors(query.GroupBy)...)...)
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

	// __qualified: its own scan resolution, HAVING = the trace-level filter part
	qualified := false
	if strings.TrimSpace(traceExpr) != "" {
		qsc, err := b.newScanContext(ctx, orgID, start, end, keys, "", traceExpr, variables)
		if err != nil {
			return nil, err
		}
		if qsc.having != nil {
			qsql, qargs := b.buildPerTraceScan(qsc.sb, start, end, qsc.resolved, qsc.maskExpr, perTraceScanOpts{
				needed:       qsc.having.used,
				havingPred:   qsc.having.pred,
				resourcePred: resourcePred,
			})
			cteFragments = append(cteFragments, fmt.Sprintf("__qualified AS (%s)", qsql))
			cteArgs = append(cteArgs, qargs)
			qualified = true
		}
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

	// grouped, limited time series → rank groups on whole-window per-trace values
	// (exact for non-composable aggregates) and prune the main scan to the top-N.
	var ranked *rankedGroups
	if requestType == qbtypes.RequestTypeTimeSeries && query.Limit > 0 && len(groupCols) > 0 {
		tsc, err := b.newScanContext(ctx, orgID, start, end, keys, spanExpr, "", variables)
		if err != nil {
			return nil, err
		}
		totalSQL, totalArgs := b.buildPerTraceScan(tsc.sb, start, end, tsc.resolved, tsc.maskExpr, perTraceScanOpts{
			groupCols:    groupCols,
			needed:       needed,
			spanPred:     tsc.spanPred,
			resourcePred: resourcePred,
			qualified:    qualified,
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
		ranked = &rankedGroups{order: query.ResolvedOrder(), groups: query.GroupBy, groupExprs: exprs, limitKeys: groupNames}
	}

	msc, err := b.newScanContext(ctx, orgID, start, end, keys, spanExpr, "", variables)
	if err != nil {
		return nil, err
	}
	perTraceSQL, perTraceArgs := b.buildPerTraceScan(msc.sb, start, end, msc.resolved, msc.maskExpr, perTraceScanOpts{
		stepSeconds:  stepSeconds,
		groupCols:    groupCols,
		needed:       needed,
		spanPred:     msc.spanPred,
		resourcePred: resourcePred,
		qualified:    qualified,
		ranked:       ranked,
	})
	cteFragments = append(cteFragments, fmt.Sprintf("__scoped_traces AS (%s)", perTraceSQL))
	cteArgs = append(cteArgs, perTraceArgs)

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
		if ranked != nil {
			sb.OrderBy("min(__group_rank)", "ts desc")
		} else if len(query.Order) != 0 {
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

	return &qbtypes.Statement{
		Query:          finalSQL,
		Args:           finalArgs,
		Warnings:       append(msc.warnings, groupWarnings...),
		WarningsDocURL: msc.warnURL,
	}, nil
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
