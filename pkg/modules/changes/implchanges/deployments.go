package implchanges

import (
	"context"
	"fmt"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/querybuilder"
	"github.com/SigNoz/signoz/pkg/telemetryschema/logstelemetryschema"
	"github.com/SigNoz/signoz/pkg/telemetryschema/tracestelemetryschema"
	"github.com/SigNoz/signoz/pkg/types/changestypes"
	"github.com/SigNoz/signoz/pkg/types/ctxtypes"
	"github.com/SigNoz/signoz/pkg/types/instrumentationtypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/huandu/go-sqlbuilder"
)

const resourceBucketSeconds = 1800

type signalTables struct {
	signal        telemetrytypes.Signal
	dbName        string
	resourceTable string
	dataTable     string
	rawAlias      string
}

var (
	tracesTables = signalTables{
		signal:        telemetrytypes.SignalTraces,
		dbName:        tracestelemetryschema.DBName,
		resourceTable: tracestelemetryschema.TracesResourceV3TableName,
		dataTable:     tracestelemetryschema.SpanIndexV3TableName,
		rawAlias:      "raw_traces",
	}
	logsTables = signalTables{
		signal:        telemetrytypes.SignalLogs,
		dbName:        logstelemetryschema.DBName,
		resourceTable: logstelemetryschema.LogsResourceV2TableName,
		dataTable:     logstelemetryschema.LogsV2TableName,
		rawAlias:      "raw_logs",
	}
)

const (
	serviceNameExpr = "multiIf(simpleJSONExtractString(labels, 'service.version') != '', simpleJSONExtractString(labels, 'service.name'), simpleJSONExtractString(labels, 'aws.ecs.task.revision') != '', COALESCE(NULLIF(simpleJSONExtractString(labels, 'aws.ecs.task.family'), ''), NULLIF(simpleJSONExtractString(labels, 'aws.ecs.service.name'), ''), ''), simpleJSONExtractString(labels, 'faas.version') != '', simpleJSONExtractString(labels, 'faas.name'), '')"
	versionExpr     = "multiIf(simpleJSONExtractString(labels, 'service.version') != '', simpleJSONExtractString(labels, 'service.version'), simpleJSONExtractString(labels, 'aws.ecs.task.revision') != '', simpleJSONExtractString(labels, 'aws.ecs.task.revision'), simpleJSONExtractString(labels, 'faas.version') != '', simpleJSONExtractString(labels, 'faas.version'), '')"
	serviceAttrExpr = "multiIf(simpleJSONExtractString(labels, 'service.version') != '', 'service.name', simpleJSONExtractString(labels, 'aws.ecs.task.revision') != '', multiIf(simpleJSONExtractString(labels, 'aws.ecs.task.family') != '', 'aws.ecs.task.family', 'aws.ecs.service.name'), simpleJSONExtractString(labels, 'faas.version') != '', 'faas.name', '')"
	versionAttrExpr = "multiIf(simpleJSONExtractString(labels, 'service.version') != '', 'service.version', simpleJSONExtractString(labels, 'aws.ecs.task.revision') != '', 'aws.ecs.task.revision', simpleJSONExtractString(labels, 'faas.version') != '', 'faas.version', '')"
	environmentExpr = "COALESCE(NULLIF(simpleJSONExtractString(labels, 'deployment.environment.name'), ''), NULLIF(simpleJSONExtractString(labels, 'deployment.environment'), ''), '')"
)

// queryTracesDeployments returns the marker rows, the history edge in ms (0
// when there is no trace history), and any filter warnings.
func (m *module) queryTracesDeployments(ctx context.Context, orgID valuer.UUID, req *changestypes.PostableChanges) ([]changestypes.DeploymentRow, int64, []string, error) {
	ctx = m.withChangesContext(ctx, telemetrytypes.SignalTraces, "ListChanges")

	rBucket, err := m.readHistoryEdge(ctx, tracesTables)
	if err != nil {
		return nil, 0, nil, err
	}
	if rBucket == 0 {
		return []changestypes.DeploymentRow{}, 0, nil, nil
	}

	filterClause, warnings, err := m.buildFilterClause(ctx, orgID, telemetrytypes.SignalTraces, req.Filter, req.Start, req.End)
	if err != nil {
		return nil, 0, nil, err
	}
	historyEdge := historyAvailableFromMs(rBucket)
	if len(warnings) > 0 {
		return []changestypes.DeploymentRow{}, historyEdge, warnings, nil
	}

	query, args := buildTracesDeploymentsQuery(filterClause, req.Start, req.End, rBucket)
	rows, err := m.telemetryStore.ClickhouseDB().Query(ctx, query, args...)
	if err != nil {
		return nil, 0, nil, errors.WrapInternalf(err, errors.CodeInternal, "failed to query traces deployments")
	}
	defer rows.Close()

	result := []changestypes.DeploymentRow{}
	for rows.Next() {
		var (
			row       = changestypes.DeploymentRow{Signal: telemetrytypes.SignalTraces}
			firstSeen time.Time
			firstIDs  []string
		)
		if err := rows.Scan(&row.Service, &row.Environment, &row.Version, &firstSeen, &firstIDs, &row.Labels, &row.ServiceAttribute, &row.VersionAttribute); err != nil {
			return nil, 0, nil, errors.WrapInternalf(err, errors.CodeInternal, "failed to scan traces deployment row")
		}
		row.FirstSeen = firstSeen.UnixMilli()
		if len(firstIDs) == 2 {
			row.TraceID = firstIDs[0]
			row.SpanID = firstIDs[1]
		}
		result = append(result, row)
	}
	if err := rows.Err(); err != nil {
		return nil, 0, nil, errors.WrapInternalf(err, errors.CodeInternal, "failed to iterate traces deployment rows")
	}

	return result, historyEdge, nil, nil
}

// queryLogsDeployments returns the marker rows, the history edge in ms (0 when
// there is no log history), and any filter warnings.
func (m *module) queryLogsDeployments(ctx context.Context, orgID valuer.UUID, req *changestypes.PostableChanges) ([]changestypes.DeploymentRow, int64, []string, error) {
	ctx = m.withChangesContext(ctx, telemetrytypes.SignalLogs, "ListChanges")

	rBucket, err := m.readHistoryEdge(ctx, logsTables)
	if err != nil {
		return nil, 0, nil, err
	}
	if rBucket == 0 {
		return []changestypes.DeploymentRow{}, 0, nil, nil
	}

	filterClause, warnings, err := m.buildFilterClause(ctx, orgID, telemetrytypes.SignalLogs, req.Filter, req.Start, req.End)
	if err != nil {
		return nil, 0, nil, err
	}
	historyEdge := historyAvailableFromMs(rBucket)
	if len(warnings) > 0 {
		return []changestypes.DeploymentRow{}, historyEdge, warnings, nil
	}

	query, args := buildLogsDeploymentsQuery(filterClause, req.Start, req.End, rBucket)
	rows, err := m.telemetryStore.ClickhouseDB().Query(ctx, query, args...)
	if err != nil {
		return nil, 0, nil, errors.WrapInternalf(err, errors.CodeInternal, "failed to query logs deployments")
	}
	defer rows.Close()

	result := []changestypes.DeploymentRow{}
	for rows.Next() {
		var (
			row         = changestypes.DeploymentRow{Signal: telemetrytypes.SignalLogs}
			firstSeenNs uint64
		)
		if err := rows.Scan(&row.Service, &row.Environment, &row.Version, &firstSeenNs, &row.LogID, &row.Attributes, &row.Labels, &row.ServiceAttribute, &row.VersionAttribute, &row.EventName); err != nil {
			return nil, 0, nil, errors.WrapInternalf(err, errors.CodeInternal, "failed to scan logs deployment row")
		}
		row.FirstSeen = int64(firstSeenNs / 1000000)
		result = append(result, row)
	}
	if err := rows.Err(); err != nil {
		return nil, 0, nil, errors.WrapInternalf(err, errors.CodeInternal, "failed to iterate logs deployment rows")
	}

	return result, historyEdge, nil, nil
}

// readHistoryEdge returns the oldest bucket the resource table holds, 0 when it
// is empty.
func (m *module) readHistoryEdge(ctx context.Context, tables signalTables) (int64, error) {
	var rBucket int64
	if err := m.telemetryStore.ClickhouseDB().QueryRow(ctx, buildHistoryEdgeQuery(tables)).Scan(&rBucket); err != nil {
		return 0, errors.WrapInternalf(err, errors.CodeInternal, "failed to read %s retention edge", tables.signal.StringValue())
	}
	return rBucket, nil
}

func buildTracesDeploymentsQuery(filterClause *sqlbuilder.WhereClause, startMs, endMs, rBucket int64) (string, []any) {
	bounds := []string{
		"fromUnixTimestamp64Milli(toInt64(?)) AS t1_dt",
		"fromUnixTimestamp64Milli(toInt64(?)) AS t2_dt",
	}
	ctes, cteArgs := buildResourcePasses(tracesTables, filterClause, startMs, endMs, rBucket, bounds, []any{startMs, endMs})

	final := buildFinalSelect(
		tracesTables,
		"argMin((raw_traces.trace_id, raw_traces.span_id), raw_traces.timestamp) AS first_ids",
		"first_seen >= t1_dt AND first_seen <= t2_dt",
	)

	return querybuilder.CombineCTEs(ctes) + final, querybuilder.PrependArgs(cteArgs, nil)
}

func buildLogsDeploymentsQuery(filterClause *sqlbuilder.WhereClause, startMs, endMs, rBucket int64) (string, []any) {
	bounds := []string{
		"toUInt64(?) * 1000000 AS t1_ns",
		"toUInt64(?) * 1000000 AS t2_ns",
	}
	ctes, cteArgs := buildResourcePasses(logsTables, filterClause, startMs, endMs, rBucket, bounds, []any{startMs, endMs})

	final := buildFinalSelect(
		logsTables,
		"argMin(raw_logs.id, raw_logs.timestamp) AS first_id, argMin(raw_logs.attributes_string, raw_logs.timestamp) AS attributes, argMin(raw_logs.event_name, raw_logs.timestamp) AS event_name",
		"first_seen >= t1_ns AND first_seen <= t2_ns",
	)

	return querybuilder.CombineCTEs(ctes) + final, querybuilder.PrependArgs(cteArgs, nil)
}

// buildResourcePasses returns the constants, the signal's time bounds and the
// two resource-table CTEs shared by both signals, with their args in order.
func buildResourcePasses(tables signalTables, filterClause *sqlbuilder.WhereClause, startMs, endMs, rBucket int64, bounds []string, boundArgs []any) ([]string, [][]any) {
	constants := []string{
		"toInt64(intDiv(?, 1000)) AS t1",
		"toInt64(intDiv(?, 1000)) AS t2",
		fmt.Sprintf("toInt64(intDiv(t1, %d) * %d) AS bt1", resourceBucketSeconds, resourceBucketSeconds),
		"toInt64(?) AS r_bucket",
	}
	constants = append(constants, bounds...)
	constantArgs := append([]any{startMs, endMs, rBucket}, boundArgs...)

	resourceTable := fmt.Sprintf("%s.%s", tables.dbName, tables.resourceTable)

	firstBucketInner := sqlbuilder.NewSelectBuilder()
	firstBucketInner.Select(
		serviceNameExpr+" AS service",
		environmentExpr+" AS env",
		versionExpr+" AS version",
		"seen_at_ts_bucket_start AS bucket",
	)
	firstBucketInner.From(resourceTable)
	firstBucketInner.Where("version != ''", "service != ''", "seen_at_ts_bucket_start <= t2")
	firstBucketInner.AddWhereClause(sqlbuilder.CopyWhereClause(filterClause))
	firstBucketInnerSQL, firstBucketArgs := firstBucketInner.BuildWithFlavor(sqlbuilder.ClickHouse)
	firstBucketSQL := fmt.Sprintf(
		"SELECT service, env, version, min(bucket) AS min_bucket FROM (%s) GROUP BY service, env, version HAVING min_bucket >= bt1 AND min_bucket > r_bucket",
		firstBucketInnerSQL,
	)

	cand := sqlbuilder.NewSelectBuilder()
	cand.Select(
		serviceNameExpr+" AS service",
		environmentExpr+" AS env",
		versionExpr+" AS version",
		"seen_at_ts_bucket_start AS min_bucket",
		"fingerprint AS fp",
		"labels",
		serviceAttrExpr+" AS service_attribute",
		versionAttrExpr+" AS version_attribute",
	)
	cand.From(resourceTable)
	cand.Where(
		"version != ''",
		"service != ''",
		"(service, env, version, seen_at_ts_bucket_start) GLOBAL IN (SELECT service, env, version, min_bucket FROM first_bucket)",
	)
	cand.AddWhereClause(sqlbuilder.CopyWhereClause(filterClause))
	candSQL, candArgs := cand.BuildWithFlavor(sqlbuilder.ClickHouse)

	ctes := make([]string, 0, len(constants)+2)
	ctes = append(ctes, constants...)
	ctes = append(ctes, fmt.Sprintf("first_bucket AS (%s)", firstBucketSQL), fmt.Sprintf("cand AS (%s)", candSQL))

	return ctes, [][]any{constantArgs, firstBucketArgs, candArgs}
}

// buildFinalSelect joins the raw table back to cand; signalSelect and having
// carry the signal-specific columns and bounds.
func buildFinalSelect(tables signalTables, signalSelect, having string) string {
	raw := tables.rawAlias
	return fmt.Sprintf(
		"SELECT cand.service, cand.env, cand.version, min(%s.timestamp) AS first_seen, %s, argMin(cand.labels, %s.timestamp) AS labels, argMin(cand.service_attribute, %s.timestamp) AS service_attribute, argMin(cand.version_attribute, %s.timestamp) AS version_attribute "+
			"FROM %s.%s AS %s "+
			"GLOBAL INNER JOIN cand ON %s.resource_fingerprint = cand.fp AND toInt64(%s.ts_bucket_start) = cand.min_bucket "+
			"WHERE (%s.ts_bucket_start, %s.resource_fingerprint) GLOBAL IN (SELECT toUInt64(min_bucket), fp FROM cand) "+
			"GROUP BY cand.service, cand.env, cand.version "+
			"HAVING %s "+
			"ORDER BY first_seen",
		raw, signalSelect, raw, raw, raw,
		tables.dbName, tables.dataTable, raw,
		raw, raw,
		raw, raw,
		having,
	)
}

func buildHistoryEdgeQuery(tables signalTables) string {
	return fmt.Sprintf("SELECT min(seen_at_ts_bucket_start) FROM %s.%s", tables.dbName, tables.resourceTable)
}

func historyAvailableFromMs(rBucket int64) int64 {
	return (rBucket + resourceBucketSeconds) * 1000
}

func (m *module) withChangesContext(ctx context.Context, signal telemetrytypes.Signal, functionName string) context.Context {
	comments := map[string]string{
		instrumentationtypes.TelemetrySignal:  signal.StringValue(),
		instrumentationtypes.CodeNamespace:    "changes",
		instrumentationtypes.CodeFunctionName: functionName,
	}
	return ctxtypes.NewContextWithCommentVals(ctx, comments)
}
