package logsstatementbuilder

import (
	"context"
	"fmt"
	"strings"

	"github.com/SigNoz/signoz/pkg/querybuilder"
	"github.com/SigNoz/signoz/pkg/telemetryschema/logstelemetryschema"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/huandu/go-sqlbuilder"
)

// buildPatternCountQuery counts a pattern() filter's logs per step without
// checking every log's id. pattern() alone counts the mappings table, and
// NOT pattern() is the count of the rest of the filter minus the count of the
// rest and pattern(). ok is false when the query doesn't qualify: one count()
// with a top-level pattern() term, no having and no group limit.
func (b *logQueryStatementBuilder) buildPatternCountQuery(
	ctx context.Context,
	orgID valuer.UUID,
	start, end uint64,
	query qbtypes.QueryBuilderQuery[qbtypes.LogAggregation],
	variables map[string]qbtypes.VariableItem,
) (*qbtypes.Statement, bool, error) {
	if query.Filter == nil || len(query.Aggregations) != 1 ||
		strings.ReplaceAll(strings.ToLower(query.Aggregations[0].Expression), " ", "") != "count()" ||
		(query.Having != nil && query.Having.Expression != "") ||
		(query.Limit > 0 && len(query.GroupBy) > 0) {
		return nil, false, nil
	}
	term, ok := querybuilder.SplitPatternTerm(query.Filter.Expression)
	if !ok {
		return nil, false, nil
	}

	if !term.Negated {
		if term.Rest != "" || len(query.GroupBy) > 0 {
			// the mappings table has no other columns to filter or group on
			return nil, false, nil
		}
		stmt, err := b.buildPatternMappingsCountQuery(ctx, orgID, start, end, query, term.Patterns)
		return stmt, err == nil, err
	}

	all := query
	all.Filter = &qbtypes.Filter{Expression: term.Rest}
	allStmt, err := b.Build(ctx, orgID, start, end, qbtypes.RequestTypeTimeSeries, all, variables)
	if err != nil {
		return nil, true, err
	}
	matching := query
	matching.Filter = &qbtypes.Filter{Expression: term.Call}
	if term.Rest != "" {
		matching.Filter.Expression = fmt.Sprintf("(%s) AND %s", term.Rest, term.Call)
	}
	matchingStmt, err := b.Build(ctx, orgID, start, end, qbtypes.RequestTypeTimeSeries, matching, variables)
	if err != nil {
		return nil, true, err
	}

	keys := []string{"ts"}
	for i, gb := range query.GroupBy {
		keys = append(keys, groupByColumnAlias(i, gb.Name))
	}
	return &qbtypes.Statement{
		Query: fmt.Sprintf(
			"SELECT %[1]s, toInt64(a.__result_0) - toInt64(b.__result_0) AS __result_0 FROM (%[2]s) AS a LEFT JOIN (%[3]s) AS b USING (%[1]s)",
			strings.Join(keys, ", "), allStmt.Query, matchingStmt.Query),
		Args:           append(append([]any{}, allStmt.Args...), matchingStmt.Args...),
		Warnings:       append(allStmt.Warnings, matchingStmt.Warnings...),
		WarningsDocURL: allStmt.WarningsDocURL,
		CostGuard:      allStmt.CostGuard,
	}, true, nil
}

func (b *logQueryStatementBuilder) buildPatternMappingsCountQuery(
	ctx context.Context,
	orgID valuer.UUID,
	start, end uint64,
	query qbtypes.QueryBuilderQuery[qbtypes.LogAggregation],
	patterns []string,
) (*qbtypes.Statement, error) {
	start = querybuilder.ToNanoSecs(start)
	end = querybuilder.ToNanoSecs(end)
	// the logs query's end is exclusive, the mappings' inclusive
	info := querybuilder.NewQueryInfo(ctx, orgID, b.fl, telemetrytypes.SignalLogs, nil, start, end-1)

	sb := sqlbuilder.NewSelectBuilder()
	where, err := logstelemetryschema.PatternMappingsWhere(info, patterns, sb)
	if err != nil {
		return nil, err
	}
	sb.Select(
		fmt.Sprintf("toStartOfInterval(fromUnixTimestamp64Nano(timestamp), INTERVAL %d SECOND) AS ts", int64(query.StepInterval.Seconds())),
		"count() AS __result_0",
	)
	sb.From(fmt.Sprintf("%s.%s", logstelemetryschema.DBName, logstelemetryschema.DistributedLogPatternMappingsTableName))
	sb.Where(where)
	sb.GroupBy("ts")
	sql, args := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
	return &qbtypes.Statement{Query: sql, Args: args}, nil
}
