package logsstatementbuilder

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/querybuilder"
	"github.com/SigNoz/signoz/pkg/telemetryschema/logstelemetryschema"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/huandu/go-sqlbuilder"
)

const (
	// patternsSampleTarget is about how many logs a patterns query counts: it
	// reads one in ceil(matching logs / patternsSampleTarget) of them.
	patternsSampleTarget = 500000

	patternsDefaultLimit = 50
	patternsMaxSteps     = 60

	patternsRateCTE    = "__pattern_rate"
	patternsLogsCTE    = "__pattern_logs"
	patternsChangesCTE = "__pattern_changes"
)

// buildPatternsQuery counts the logs of the query by the pattern the template
// miner mapped them to. Mappings are sharded like the logs, so each shard
// matches its own logs against its own mappings. Patterns that widened since
// are counted under their current ID. Above patternsSampleTarget matching
// logs, both sides keep the same hash sample of IDs.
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

	frag, args, skipResourceFilter, err := b.maybeAttachResourceFilter(ctx, orgID, sqlbuilder.NewSelectBuilder(), query, start, end, variables)
	if err != nil {
		return nil, err
	}
	if frag != "" {
		cteFragments = append(cteFragments, frag)
		cteArgs = append(cteArgs, args)
	}
	filteredLogs := func(table, selectExpr string) (*sqlbuilder.SelectBuilder, querybuilder.PreparedWhereClause, error) {
		logsSB := sqlbuilder.NewSelectBuilder()
		logsSB.Select(selectExpr).From(fmt.Sprintf("%s.%s", logstelemetryschema.DBName, table))
		if frag != "" {
			logsSB.Where("resource_fingerprint GLOBAL IN (SELECT fingerprint FROM __resource_filter)")
		}
		where, err := b.addFilterCondition(ctx, orgID, logsSB, start, end, query, keys, variables, skipResourceFilter)
		return logsSB, where, err
	}

	rateSB, preparedWhereClause, err := filteredLogs(logstelemetryschema.LogsV2TableName, fmt.Sprintf("greatest(toUInt64(1), toUInt64(ceil(count() / %d))) AS rate", patternsSampleTarget))
	if err != nil {
		return nil, err
	}
	rateSQL, rateArgs := rateSB.BuildWithFlavor(sqlbuilder.ClickHouse)
	cteFragments = append(cteFragments, fmt.Sprintf("%s AS (%s)", patternsRateCTE, rateSQL))
	cteArgs = append(cteArgs, rateArgs)
	rate := fmt.Sprintf("(SELECT rate FROM %s)", patternsRateCTE)

	hasFilter := query.Filter != nil && strings.TrimSpace(query.Filter.Expression) != ""
	if hasFilter {
		// read on each shard against that shard's mappings
		logsSB, _, err := filteredLogs(logstelemetryschema.LogsV2LocalTableName, logstelemetryschema.LogsV2IDColumn)
		if err != nil {
			return nil, err
		}
		logsSB.Where(fmt.Sprintf("xxHash64(%s) %% %s = 0", logstelemetryschema.LogsV2IDColumn, rate))
		logsSQL, logsArgs := logsSB.BuildWithFlavor(sqlbuilder.ClickHouse)
		cteFragments = append(cteFragments, fmt.Sprintf("%s AS (%s)", patternsLogsCTE, logsSQL))
		cteArgs = append(cteArgs, logsArgs)
	}

	cteFragments = append(cteFragments, fmt.Sprintf(
		"%s AS (SELECT from_id, argMax(to_id, window_id) AS to_id FROM %s.%s GROUP BY from_id)",
		patternsChangesCTE, logstelemetryschema.DBName, logstelemetryschema.LogPatternEvolutionsTableName))
	cteArgs = append(cteArgs, nil)

	startTime, endTime := time.Unix(0, int64(start)), time.Unix(0, int64(end))
	bucketStart := uint64(startTime.Unix()) / logstelemetryschema.PatternBucketSeconds * logstelemetryschema.PatternBucketSeconds
	bucketEnd := uint64(endTime.Unix())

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
	sb.Where(
		sb.Between("m.ts_bucket_start", bucketStart, bucketEnd),
		sb.GE("m.timestamp", start),
		sb.LT("m.timestamp", end),
		fmt.Sprintf("xxHash64(m.log_id) %% %s = 0", rate),
	)
	if frag != "" {
		sb.Where("m.resource_fingerprint GLOBAL IN (SELECT fingerprint FROM __resource_filter)")
	}
	if hasFilter {
		sb.Where(fmt.Sprintf("m.log_id IN (SELECT %s FROM %s)", logstelemetryschema.LogsV2IDColumn, patternsLogsCTE))
	}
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
		Query:          querybuilder.CombineCTEs(cteFragments) + mainSQL,
		Args:           querybuilder.PrependArgs(cteArgs, append(countsArgs, templatesArgs...)),
		Warnings:       preparedWhereClause.Warnings,
		WarningsDocURL: preparedWhereClause.WarningsDocURL,
		CostGuard:      b.costGuardFor(ctx, orgID, preparedWhereClause.RequiresCostGuard),
	}, nil
}
