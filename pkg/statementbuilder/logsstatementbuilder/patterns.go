package logsstatementbuilder

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	grammar "github.com/SigNoz/signoz/pkg/parser/filterquery/grammar"
	"github.com/SigNoz/signoz/pkg/querybuilder"
	"github.com/SigNoz/signoz/pkg/telemetryschema/logstelemetryschema"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/antlr4-go/antlr/v4"
	"github.com/huandu/go-sqlbuilder"
)

const (
	// patternsSampleTarget is about how many logs a patterns query counts: it
	// reads one in ceil(matching logs / patternsSampleTarget) of them.
	patternsSampleTarget = 500000

	patternsDefaultLimit = 50
	patternsMaxSteps     = 60

	patternsRateCTE    = "__pattern_rate"
	patternsChangesCTE = "__pattern_changes"
)

// buildPatternsQuery counts the logs of the query by the pattern the template
// miner mapped them to, from the mappings table alone. Patterns that widened
// since are counted under their current ID. Above patternsSampleTarget
// mappings, it counts a hash sample of log IDs.
func (b *logQueryStatementBuilder) buildPatternsQuery(
	ctx context.Context,
	orgID valuer.UUID,
	sb *sqlbuilder.SelectBuilder,
	query qbtypes.QueryBuilderQuery[qbtypes.LogAggregation],
	start, end uint64,
	keys map[string][]*telemetrytypes.TelemetryFieldKey,
	variables map[string]qbtypes.VariableItem,
) (*qbtypes.Statement, error) {
	var (
		cteFragments []string
		cteArgs      [][]any
	)

	limit := query.Limit
	if limit <= 0 {
		limit = patternsDefaultLimit
	}
	if limit > qbtypes.PatternsMaxLimit {
		return nil, errors.NewInvalidInputf(errors.CodeInvalidInput, "pattern requests return at most %d patterns, got limit %d", qbtypes.PatternsMaxLimit, limit)
	}

	warnings, dropFilter := ignoredPatternsFilterWarnings(query, keys)

	var resourceFilter *qbtypes.Statement
	if !dropFilter {
		var err error
		resourceFilter, err = b.resourceFilterResolver.StatementBuilder().Build(ctx, orgID, start, end, qbtypes.RequestTypeRaw, query, variables)
		if err != nil {
			return nil, err
		}
	}
	if resourceFilter != nil {
		cteFragments = append(cteFragments, fmt.Sprintf("__resource_filter AS (%s)", resourceFilter.Query))
		cteArgs = append(cteArgs, resourceFilter.Args)
	}

	startTime, endTime := time.Unix(0, int64(start)), time.Unix(0, int64(end))
	bucketStart := uint64(startTime.Unix()) / logstelemetryschema.PatternBucketSeconds * logstelemetryschema.PatternBucketSeconds
	bucketEnd := uint64(endTime.Unix())

	mappingsWhere := func(sb *sqlbuilder.SelectBuilder, prefix string) {
		sb.Where(
			sb.Between(prefix+"ts_bucket_start", bucketStart, bucketEnd),
			sb.GE(prefix+"timestamp", start),
			sb.LT(prefix+"timestamp", end),
		)
		if resourceFilter != nil {
			sb.Where(prefix + "resource_fingerprint GLOBAL IN (SELECT fingerprint FROM __resource_filter)")
		}
	}

	rateSB := sqlbuilder.NewSelectBuilder()
	rateSB.Select(fmt.Sprintf("greatest(toUInt64(1), toUInt64(ceil(count() / %d))) AS rate", patternsSampleTarget)).
		From(fmt.Sprintf("%s.%s", logstelemetryschema.DBName, logstelemetryschema.DistributedLogPatternMappingsTableName))
	mappingsWhere(rateSB, "")
	rateSQL, rateArgs := rateSB.BuildWithFlavor(sqlbuilder.ClickHouse)
	cteFragments = append(cteFragments, fmt.Sprintf("%s AS (%s)", patternsRateCTE, rateSQL))
	cteArgs = append(cteArgs, rateArgs)
	rate := fmt.Sprintf("(SELECT rate FROM %s)", patternsRateCTE)

	cteFragments = append(cteFragments, fmt.Sprintf(
		"%s AS (SELECT from_id, argMax(to_id, window_id) AS to_id FROM %s.%s GROUP BY from_id)",
		patternsChangesCTE, logstelemetryschema.DBName, logstelemetryschema.LogPatternEvolutionsTableName))
	cteArgs = append(cteArgs, nil)

	stepNs := uint64(query.StepInterval.Seconds()) * querybuilder.NsToSeconds
	if stepNs == 0 {
		stepNs = querybuilder.RecommendedStepInterval(start, end) * querybuilder.NsToSeconds
	}
	if steps := (end - start) / stepNs; steps > patternsMaxSteps {
		stepNs = (end - start + patternsMaxSteps - 1) / patternsMaxSteps
	}
	stepExpr := fmt.Sprintf("toInt64(%[1]d + intDiv(m.timestamp - %[1]d, %[2]d) * %[2]d)", start, stepNs)

	sb.Select(
		fmt.Sprintf("toString(ifNull(nullIf(c.to_id, 0), m.pattern_id)) AS %s", qbtypes.PatternsColumnID),
		fmt.Sprintf("count() AS %s", qbtypes.PatternsColumnSampledCount),
		fmt.Sprintf("%s AS %s", rate, qbtypes.PatternsColumnSampleRate),
		fmt.Sprintf("sum(count()) OVER () AS %s", qbtypes.PatternsColumnTotal),
		fmt.Sprintf("tupleElement(sumMap([%s], [toInt64(1)]) AS __trend, 1) AS %s", stepExpr, qbtypes.PatternsColumnTrendTs),
		fmt.Sprintf("tupleElement(__trend, 2) AS %s", qbtypes.PatternsColumnTrendCounts),
	)
	sb.From(fmt.Sprintf("%s.%s AS m", logstelemetryschema.DBName, logstelemetryschema.DistributedLogPatternMappingsTableName))
	sb.JoinWithOption(sqlbuilder.LeftJoin, fmt.Sprintf("%s AS c", patternsChangesCTE), "c.from_id = m.pattern_id")
	mappingsWhere(sb, "m.")
	sb.Where(fmt.Sprintf("xxHash64(m.log_id) %% %s = 0", rate))
	sb.GroupBy(qbtypes.PatternsColumnID)
	sb.OrderBy(fmt.Sprintf("%s DESC", qbtypes.PatternsColumnSampledCount), fmt.Sprintf("%s ASC", qbtypes.PatternsColumnID))
	sb.Limit(limit)
	if query.Offset > 0 {
		sb.Offset(query.Offset)
	}
	countsSQL, countsArgs := sb.BuildWithFlavor(sqlbuilder.ClickHouse)

	// templates are written by processing time, so late logs need the next bucket
	templatesSB := sqlbuilder.NewSelectBuilder()
	templatesSB.Select("toString(pattern_id) AS id", "any(template) AS template").
		From(fmt.Sprintf("%s.%s", logstelemetryschema.DBName, logstelemetryschema.LogPatternTemplatesTableName)).
		Where(templatesSB.Between("ts_bucket_start", bucketStart, bucketEnd+logstelemetryschema.PatternBucketSeconds)).
		GroupBy("pattern_id")
	templatesSQL, templatesArgs := templatesSB.BuildWithFlavor(sqlbuilder.ClickHouse)

	mainSQL := fmt.Sprintf(
		"SELECT p.%[1]s AS %[1]s, ifNull(t.template, '') AS %[2]s, p.%[3]s AS %[3]s, p.%[4]s AS %[4]s, p.%[5]s AS %[5]s, p.%[6]s AS %[6]s, p.%[7]s AS %[7]s"+
			" FROM (%[8]s) AS p LEFT JOIN (%[9]s) AS t ON t.id = p.%[1]s ORDER BY p.%[3]s DESC, p.%[1]s ASC",
		qbtypes.PatternsColumnID, qbtypes.PatternsColumnPattern, qbtypes.PatternsColumnSampledCount,
		qbtypes.PatternsColumnSampleRate, qbtypes.PatternsColumnTotal, qbtypes.PatternsColumnTrendTs,
		qbtypes.PatternsColumnTrendCounts, countsSQL, templatesSQL)

	return &qbtypes.Statement{
		Query:    querybuilder.CombineCTEs(cteFragments) + mainSQL,
		Args:     querybuilder.PrependArgs(cteArgs, append(countsArgs, templatesArgs...)),
		Warnings: warnings,
	}, nil
}

type patternsFilterListener struct {
	grammar.BaseFilterQueryListener
	keys     []string
	nonKeyed []string
	inCall   int
	hasOr    bool
}

func (l *patternsFilterListener) EnterKey(ctx *grammar.KeyContext) {
	if l.inCall == 0 {
		l.keys = append(l.keys, ctx.GetText())
	}
}

func (l *patternsFilterListener) EnterOrExpression(ctx *grammar.OrExpressionContext) {
	l.hasOr = l.hasOr || len(ctx.AllOR()) > 0
}

func (l *patternsFilterListener) EnterFullText(ctx *grammar.FullTextContext) {
	l.setNonKeyed(ctx.GetText())
}

func (l *patternsFilterListener) EnterFunctionCall(ctx *grammar.FunctionCallContext) {
	l.setNonKeyed(ctx.GetText())
	l.inCall++
}

func (l *patternsFilterListener) ExitFunctionCall(*grammar.FunctionCallContext) {
	l.inCall--
}

func (l *patternsFilterListener) EnterSearchCall(ctx *grammar.SearchCallContext) {
	l.setNonKeyed(ctx.GetText())
}

func (l *patternsFilterListener) EnterPatternCall(ctx *grammar.PatternCallContext) {
	l.setNonKeyed(ctx.GetText())
}

func (l *patternsFilterListener) setNonKeyed(text string) {
	l.nonKeyed = append(l.nonKeyed, text)
}

// ignoredPatternsFilterWarnings names the filter terms that are not resource
// attribute conditions: patterns are counted from the mappings table, so only
// the filter's resource conditions apply, the way the resource filter extracts them.
// With an OR, dropping a term would narrow the filter, so the whole filter is dropped.
func ignoredPatternsFilterWarnings(query qbtypes.QueryBuilderQuery[qbtypes.LogAggregation], keys map[string][]*telemetrytypes.TelemetryFieldKey) ([]string, bool) {
	if query.Filter == nil || strings.TrimSpace(query.Filter.Expression) == "" {
		return nil, false
	}

	parser := grammar.NewFilterQueryParser(antlr.NewCommonTokenStream(grammar.NewFilterQueryLexer(antlr.NewInputStream(query.Filter.Expression)), 0))
	parser.RemoveErrorListeners()
	listener := &patternsFilterListener{}
	antlr.ParseTreeWalkerDefault.Walk(listener, parser.Query())

	ignored := listener.nonKeyed
	for _, text := range listener.keys {
		key := telemetrytypes.GetFieldKeyFromKeyText(text)
		if key.FieldContext == telemetrytypes.FieldContextResource {
			continue
		}
		matches := keys[key.Name]
		isResource := key.FieldContext == telemetrytypes.FieldContextUnspecified && len(matches) > 0
		for _, match := range matches {
			isResource = isResource && match.FieldContext == telemetrytypes.FieldContextResource
		}
		if !isResource {
			ignored = append(ignored, text)
		}
	}
	if len(ignored) == 0 {
		return nil, false
	}
	if listener.hasOr {
		return []string{fmt.Sprintf("patterns are filtered by resource attributes only; the filter has OR with other terms (%s), so it is ignored", strings.Join(ignored, ", "))}, true
	}
	return []string{fmt.Sprintf("patterns are filtered by resource attributes only; ignored: %s", strings.Join(ignored, ", "))}, false
}
