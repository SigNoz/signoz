package querier

import (
	"context"
	"encoding/base64"
	"fmt"
	"log/slog"
	"strconv"
	"strings"
	"time"

	"github.com/ClickHouse/clickhouse-go/v2"
	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/telemetryschema/tracestelemetryschema"
	"github.com/SigNoz/signoz/pkg/telemetrystore"
	"github.com/SigNoz/signoz/pkg/types/ctxtypes"
	"github.com/SigNoz/signoz/pkg/types/instrumentationtypes"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

const estimateTimeout = 5 * time.Second

const traceOutsideRangeWarn = "Query %s references a trace_id that exists between %s and %s (UTC) but lies outside the selected time range; adjust the time range to see results"

type builderQuery[T any] struct {
	logger         *slog.Logger
	telemetryStore telemetrystore.TelemetryStore
	orgID          valuer.UUID
	stmtBuilder    qbtypes.StatementBuilder[T]
	queryType      qbtypes.QueryType
	spec           qbtypes.QueryBuilderQuery[T]
	variables      map[string]qbtypes.VariableItem

	fromMS uint64
	toMS   uint64
	kind   qbtypes.RequestType

	builderConfig builderConfig
}

var _ qbtypes.Query = (*builderQuery[any])(nil)
var _ qbtypes.StatementProvider = (*builderQuery[any])(nil)

type builderConfig struct {
	logTraceIDWindowPaddingMS uint64
}

func newBuilderQuery[T any](
	logger *slog.Logger,
	telemetryStore telemetrystore.TelemetryStore,
	orgID valuer.UUID,
	stmtBuilder qbtypes.StatementBuilder[T],
	queryType qbtypes.QueryType,
	spec qbtypes.QueryBuilderQuery[T],
	tr qbtypes.TimeRange,
	kind qbtypes.RequestType,
	variables map[string]qbtypes.VariableItem,
	cfg builderConfig,
) *builderQuery[T] {
	return &builderQuery[T]{
		logger:         logger,
		telemetryStore: telemetryStore,
		orgID:          orgID,
		stmtBuilder:    stmtBuilder,
		queryType:      queryType,
		spec:           spec,
		variables:      variables,
		fromMS:         tr.From,
		toMS:           tr.To,
		kind:           kind,
		builderConfig:  cfg,
	}
}

func (q *builderQuery[T]) Fingerprint() string {

	if (q.spec.Signal == telemetrytypes.SignalTraces ||
		q.spec.Signal == telemetrytypes.SignalLogs) && !q.kind.IsBuiltFromTimeSeries() {
		// No caching for non-timeseries queries
		return ""
	}

	// AI trace aggregations qualify and rank traces on whole-window per-trace
	// values, which do not decompose into cacheable time buckets.
	if q.queryType == qbtypes.QueryTypeBuilderAI {
		return ""
	}

	// A limit ranks the groups over the statement window, so the pieces of a
	// window rank differently from the window. Such a query is never served
	// from the cache.
	if (q.spec.Signal == telemetrytypes.SignalLogs || q.spec.Signal == telemetrytypes.SignalTraces) && len(q.spec.GroupBy) > 0 && q.spec.Limit > 0 {
		return ""
	}

	// Create a deterministic fingerprint for builder queries
	// This needs to include all fields that affect the query results
	parts := []string{q.queryType.StringValue()}

	// A heatmap and a time series query can share every spec field and still
	// return different rows, so the request type has to separate their entries
	parts = append(parts, fmt.Sprintf("requestType=%s", q.kind.StringValue()))

	// Add signal type
	parts = append(parts, fmt.Sprintf("signal=%s", q.spec.Signal.StringValue()))

	// Add source type
	parts = append(parts, fmt.Sprintf("source=%s", q.spec.Source.StringValue()))

	// Add step interval if present
	parts = append(parts, fmt.Sprintf("step=%s", q.spec.StepInterval.String()))

	// Add aggregations (convert to string representation)
	if len(q.spec.Aggregations) > 0 {
		aggParts := []string{}
		for _, agg := range q.spec.Aggregations {
			switch a := any(agg).(type) {
			case qbtypes.TraceAggregation:
				aggParts = append(aggParts, a.Expression)
			case qbtypes.LogAggregation:
				aggParts = append(aggParts, a.Expression)
			case qbtypes.MetricAggregation:
				var spaceAggParamStr string
				if a.ComparisonSpaceAggregationParam != nil {
					spaceAggParamStr = a.ComparisonSpaceAggregationParam.StringValue()
				}
				part := fmt.Sprintf("%s:%s:%s:%s:%s",
					a.MetricName,
					a.Temporality.StringValue(),
					a.TimeAggregation.StringValue(),
					a.SpaceAggregation.StringValue(),
					spaceAggParamStr,
				)
				if a.Reduced {
					oneDay := uint64(24 * time.Hour.Milliseconds())
					route := "reduced"
					if q.toMS-q.fromMS < oneDay && q.fromMS >= uint64(time.Now().UnixMilli())-oneDay {
						route = "buffer"
					}
					part += ":" + route
				}
				if a.HeatmapBucketing != nil {
					part += ":" + fingerprintHeatmapBucketing(*a.HeatmapBucketing)
				}
				aggParts = append(aggParts, part)
			}
		}
		parts = append(parts, fmt.Sprintf("aggs=[%s]", strings.Join(aggParts, ",")))
	}

	// A metrics heatmap carries its axis on the aggregation, which the loop above
	// already fingerprinted. Logs and traces carry it on the spec.
	if q.kind.CountsIntoBuckets() && q.spec.Signal != telemetrytypes.SignalMetrics {
		parts = append(parts, "buckets="+fingerprintHeatmapBucketing(q.spec.BucketOptions.ToHeatmapBucketing()))
	}

	// Add filter if present
	if q.spec.Filter != nil && q.spec.Filter.Expression != "" {
		parts = append(parts, fmt.Sprintf("filter=%s", q.spec.Filter.Expression))

		for name, item := range q.variables {
			if strings.Contains(q.spec.Filter.Expression, "$"+name) {
				parts = append(parts, fmt.Sprintf("%s=%s", name, fmt.Sprint(item.Value)))
			}
		}
	}

	// Add group by keys
	if len(q.spec.GroupBy) > 0 {
		groupByParts := []string{}
		for _, gb := range q.spec.GroupBy {
			groupByParts = append(groupByParts, fingerprintGroupByKey(gb))
		}
		parts = append(parts, fmt.Sprintf("groupby=[%s]", strings.Join(groupByParts, ",")))
	}

	// Add order by
	if len(q.spec.Order) > 0 {
		orderParts := []string{}
		for _, o := range q.spec.Order {
			orderParts = append(orderParts, fingerprintOrderBy(o))
		}
		parts = append(parts, fmt.Sprintf("order=[%s]", strings.Join(orderParts, ",")))
	}

	// Add limit and offset
	if q.spec.Limit > 0 {
		parts = append(parts, fmt.Sprintf("limit=%d", q.spec.Limit))
	}
	if q.spec.Offset > 0 {
		parts = append(parts, fmt.Sprintf("offset=%d", q.spec.Offset))
	}

	// Add having clause
	if q.spec.Having != nil && q.spec.Having.Expression != "" {
		parts = append(parts, fmt.Sprintf("having=%s", q.spec.Having.Expression))
	}

	if q.spec.ShiftBy != 0 {
		parts = append(parts, fmt.Sprintf("shiftby=%d", q.spec.ShiftBy))
	}

	return strings.Join(parts, "&")
}

// fingerprintHeatmapBucketing captures only what changes the rows ClickHouse
// returns, which is why LogBucketsSpec.Scale is absent: coarsening it happens in
// postprocessing, so every scale reads one cache entry.
func fingerprintHeatmapBucketing(b qbtypes.HeatmapBucketing) string {
	if b.Kind == qbtypes.BucketsKindLinear {
		return fmt.Sprintf("%s:%v:%d", b.Kind.StringValue(), b.MaxValue, b.NumBuckets)
	}
	return b.Kind.StringValue()
}

func fingerprintGroupByKey(gb qbtypes.GroupByKey) string {
	return fingerprintFieldKey(gb.TelemetryFieldKey)
}

func fingerprintOrderBy(o qbtypes.OrderBy) string {
	return fmt.Sprintf("%s:%s", fingerprintFieldKey(o.Key.TelemetryFieldKey), o.Direction.StringValue())
}

func fingerprintFieldKey(key telemetrytypes.TelemetryFieldKey) string {
	// Include the essential fields that identify a field key
	return fmt.Sprintf("%s-%s-%s-%s",
		key.Name,
		key.FieldDataType.StringValue(),
		key.FieldContext.StringValue(),
		key.Signal.StringValue())
}

func (q *builderQuery[T]) Window() (uint64, uint64) {
	return q.fromMS, q.toMS
}

// must be a single query, ordered by timestamp (logs need an id tie-break).
func (q *builderQuery[T]) isWindowList() bool {
	if len(q.spec.Order) == 0 {
		return false
	}

	// first ORDER BY must be `timestamp`
	if q.spec.Order[0].Key.Name != "timestamp" {
		return false
	}

	if q.spec.Signal == telemetrytypes.SignalLogs {
		// logs require timestamp,id with identical direction
		if len(q.spec.Order) != 2 || q.spec.Order[1].Key.Name != "id" ||
			q.spec.Order[1].Direction != q.spec.Order[0].Direction {
			return false
		}
	}
	return true
}

// Statement renders the SQL without executing it, for the preview path.
func (q *builderQuery[T]) Statement(ctx context.Context) (*qbtypes.Statement, error) {
	return q.stmtBuilder.Build(ctx, q.orgID, q.fromMS, q.toMS, q.kind, q.spec, q.variables)
}

func (q *builderQuery[T]) Execute(ctx context.Context) (*qbtypes.Result, error) {

	// can we do window based pagination?
	if q.kind == qbtypes.RequestTypeRaw && q.isWindowList() {
		return q.executeWindowList(ctx)
	}

	fromMS, toMS := q.fromMS, q.toMS
	if q.spec.Signal == telemetrytypes.SignalTraces || q.spec.Signal == telemetrytypes.SignalLogs {
		var overlap bool
		var warning string
		fromMS, toMS, overlap, warning = q.narrowWindowByTraceID(ctx, fromMS, toMS)
		if !overlap {
			res := emptyResultFor(q.kind, q.spec.Name)
			if warning != "" {
				res.Warnings = []string{warning}
			}
			return res, nil
		}
	}

	stmt, err := q.stmtBuilder.Build(ctx, q.orgID, fromMS, toMS, q.kind, q.spec, q.variables)
	if err != nil {
		return nil, err
	}

	if err := q.enforceEstimate(ctx, stmt); err != nil {
		return nil, err
	}

	// Execute the query with proper context for partial value detection
	result, err := q.executeWithContext(ctx, stmt.Query, stmt.Args)
	if err != nil {
		return nil, err
	}

	result.Warnings = stmt.Warnings
	result.WarningsDocURL = stmt.WarningsDocURL
	return result, nil
}

// estimateRows returns the per-shard EXPLAIN ESTIMATE scan rows for a cost-guarded
// statement. guarded=false means nothing to enforce; a non-nil error means reject.
// Callers own the budget comparison (per-statement or cumulative).
func (q *builderQuery[T]) estimateRows(ctx context.Context, stmt *qbtypes.Statement) (int64, bool, error) {
	if stmt.CostGuard == nil || stmt.CostGuard.MaxScanRows <= 0 {
		return 0, false, nil
	}

	estCtx, cancel := context.WithTimeout(ctx, estimateTimeout)
	defer cancel()

	entries, err := q.telemetryStore.Estimate(estCtx, stmt.Query, stmt.Args...)
	if err != nil {
		if ctx.Err() != nil {
			return 0, true, ctx.Err()
		}
		if errors.Is(estCtx.Err(), context.DeadlineExceeded) {
			return 0, true, errors.NewInvalidInputf(errors.CodeInvalidInput,
				"This query is too broad to plan within %s", estimateTimeout).
				WithSuggestions(costGuardSuggestions(stmt.CostGuard.Warning)...)
		}
		return 0, true, err
	}

	var rows int64
	for _, e := range entries {
		rows += e.Rows
	}
	return rows, true, nil
}

// enforceEstimate rejects a scan-heavy statement whose estimate exceeds its own
// budget, before executing. Budget 0 disables.
func (q *builderQuery[T]) enforceEstimate(ctx context.Context, stmt *qbtypes.Statement) error {
	rows, guarded, err := q.estimateRows(ctx, stmt)
	if err != nil {
		return err
	}
	if !guarded {
		return nil
	}
	if budget := stmt.CostGuard.MaxScanRows; rows > budget {
		return errors.NewInvalidInputf(errors.CodeInvalidInput,
			"This query would scan about %d rows per shard in this range, over the per-shard limit of %d", rows, budget).
			WithSuggestions(costGuardSuggestions(stmt.CostGuard.Warning)...)
	}
	return nil
}

// costGuardSuggestions leads with the requirement's advisory (e.g. the search() hint),
// then how to get under budget.
func costGuardSuggestions(advisory string) []string {
	suggestions := make([]string, 0, 2)
	if advisory != "" {
		suggestions = append(suggestions, advisory)
	}
	return append(suggestions, "Narrow the time range or add a more selective filter.")
}

// narrowWindowByTraceID inspects the filter for trace_id predicates and clamps
// [fromMS,toMS] to the time range stored in signoz_traces.distributed_trace_summary.
// Returns the (possibly narrowed) window, overlap=false when the trace lies
// completely outside the query window (callers should short-circuit), and a
// warning string the caller should attach to the empty result when the trace
// exists but is outside the selected window.
//
// When the trace_id is not present in trace_summary the behaviour differs by
// signal:
//   - traces: trace_summary is derived from the spans table, so a missing row
//     means no spans exist for that trace_id; we short-circuit to empty.
//   - logs: logs can carry a trace_id even when traces are not ingested at all
//     (e.g. traces disabled). We must not short-circuit; instead leave the
//     window untouched and let the query run.
func (q *builderQuery[T]) narrowWindowByTraceID(ctx context.Context, fromMS, toMS uint64) (uint64, uint64, bool, string) {
	if q.spec.Filter == nil || q.spec.Filter.Expression == "" {
		return fromMS, toMS, true, ""
	}

	traceIDs, found := tracestelemetryschema.ExtractTraceIDsFromFilter(q.spec.Filter.Expression)
	if !found || len(traceIDs) == 0 {
		return fromMS, toMS, true, ""
	}

	finder := tracestelemetryschema.NewTraceTimeRangeFinder(q.telemetryStore)
	traceStart, traceEnd, exists, err := finder.GetTraceTimeRangeMulti(ctx, traceIDs)
	if err != nil {
		return fromMS, toMS, true, ""
	}
	if !exists {
		if q.spec.Signal == telemetrytypes.SignalTraces {
			q.logger.DebugContext(ctx, "trace_id not found in trace_summary; short-circuiting traces query to empty",
				slog.Any("trace_ids", traceIDs))
			return fromMS, toMS, false, ""
		}
		q.logger.DebugContext(ctx, "trace_id not found in trace_summary; leaving time range untouched for logs",
			slog.Any("trace_ids", traceIDs))
		return fromMS, toMS, true, ""
	}

	traceStartMS := uint64(traceStart) / 1_000_000
	traceEndMS := uint64(traceEnd) / 1_000_000
	if traceStartMS == 0 || traceEndMS == 0 {
		return fromMS, toMS, true, ""
	}

	// Logs can be flushed slightly after the span ends. The trace
	// time range comes from the spans table, so for logs we widen it by the
	// configured padding before clamping. Keep the actual recorded bounds for
	// the user-facing warning so it reports where the trace truly lies, not the
	// padded range.
	actualStartMS, actualEndMS := traceStartMS, traceEndMS
	if q.spec.Signal == telemetrytypes.SignalLogs {
		traceStartMS -= q.builderConfig.logTraceIDWindowPaddingMS
		traceEndMS += q.builderConfig.logTraceIDWindowPaddingMS
	}

	if traceStartMS > toMS || traceEndMS < fromMS {
		traceStartUTC := time.UnixMilli(int64(actualStartMS)).UTC().Format(time.RFC3339)
		traceEndUTC := time.UnixMilli(int64(actualEndMS)).UTC().Format(time.RFC3339)
		return fromMS, toMS, false, fmt.Sprintf(traceOutsideRangeWarn, q.spec.Name, traceStartUTC, traceEndUTC)
	}
	if traceStartMS > fromMS {
		fromMS = traceStartMS
	}
	if traceEndMS < toMS {
		toMS = traceEndMS
	}
	q.logger.DebugContext(ctx, "optimized time range using trace_id lookup",
		slog.String("signal", q.spec.Signal.StringValue()),
		slog.Any("trace_ids", traceIDs),
		slog.Uint64("start", fromMS),
		slog.Uint64("end", toMS))
	return fromMS, toMS, true, ""
}

// emptyResultFor returns an empty result payload appropriate for the given kind.
func emptyResultFor(kind qbtypes.RequestType, queryName string) *qbtypes.Result {
	var value any
	switch {
	case kind.IsBuiltFromTimeSeries():
		value = &qbtypes.TimeSeriesData{QueryName: queryName}
	case kind == qbtypes.RequestTypeScalar:
		value = &qbtypes.ScalarData{QueryName: queryName}
	default:
		value = &qbtypes.RawData{QueryName: queryName}
	}
	return &qbtypes.Result{
		Type:  kind,
		Value: value,
	}
}

// executeWithContext executes the query with query window and step context for partial value detection.
func (q *builderQuery[T]) executeWithContext(ctx context.Context, query string, args []any) (*qbtypes.Result, error) {
	ctx = ctxtypes.NewContextWithCommentVals(ctx, map[string]string{
		instrumentationtypes.TelemetrySignal: q.spec.Signal.StringValue(),
		instrumentationtypes.QueryDuration:   instrumentationtypes.DurationBucket(q.fromMS, q.toMS),
	})

	totalRows := uint64(0)
	totalBytes := uint64(0)
	elapsed := time.Duration(0)

	ctx = clickhouse.Context(ctx, clickhouse.WithProgress(func(p *clickhouse.Progress) {
		totalRows += p.Rows
		totalBytes += p.Bytes
		elapsed += p.Elapsed
	}))

	rows, err := q.telemetryStore.ClickhouseDB().Query(ctx, query, args...)
	if err != nil {
		if errors.Is(err, context.DeadlineExceeded) {
			return nil, errors.Newf(errors.TypeTimeout, errors.CodeTimeout, "Query timed out").
				WithAdditional("Try refining your search by adding relevant resource attributes filtering")
		}

		if !errors.Is(err, context.Canceled) {
			return nil, errors.Newf(
				errors.TypeInternal,
				errors.CodeInternal,
				"Something went wrong on our end. It's not you, it's us. Our team is notified about it. Reach out to support if issue persists.",
			)
		}

		return nil, err
	}
	defer rows.Close()

	// Pass query window and step for partial value detection
	queryWindow := &qbtypes.TimeRange{From: q.fromMS, To: q.toMS}

	kind := q.kind
	// all metric queries are time series then reduced if required, except
	// heatmaps, whose statement returns a row per bucket rather than per point
	if q.spec.Signal == telemetrytypes.SignalMetrics && !kind.CountsIntoBuckets() {
		kind = qbtypes.RequestTypeTimeSeries
	}

	payload, err := consume(rows, kind, queryWindow, q.spec.StepInterval, q.spec.Name)
	if err != nil {
		return nil, err
	}

	// TODO: This should move to readAsRaw function in consume.go but for now we are keeping it here since it's only relevant for traces
	if q.spec.Signal == telemetrytypes.SignalTraces {
		if raw, ok := payload.(*qbtypes.RawData); ok {
			for _, rr := range raw.Rows {
				mergeSpanAttributeColumns(rr.Data)
			}
		}
	}

	return &qbtypes.Result{
		Type:  q.kind,
		Value: payload,
		Stats: qbtypes.ExecStats{
			RowsScanned:  totalRows,
			BytesScanned: totalBytes,
			DurationMS:   uint64(elapsed.Milliseconds()),
		},
	}, nil
}

func (q *builderQuery[T]) executeWindowList(ctx context.Context) (*qbtypes.Result, error) {
	isAsc := len(q.spec.Order) > 0 &&
		strings.ToLower(string(q.spec.Order[0].Direction.StringValue())) == "asc"

	fromMS, toMS := q.fromMS, q.toMS

	// Adjust [fromMS,toMS] window if a cursor was supplied
	if cur := strings.TrimSpace(q.spec.Cursor); cur != "" {
		if ts, err := decodeCursor(cur); err == nil {
			if isAsc {
				if uint64(ts) >= fromMS {
					fromMS = uint64(ts + 1)
				}
			} else { // DESC
				if uint64(ts) <= toMS {
					toMS = uint64(ts - 1)
				}
			}
		}
	}

	reqLimit := q.spec.Limit
	if reqLimit == 0 {
		reqLimit = 10_000 // sane upper-bound default
	}
	offsetLeft := q.spec.Offset

	var rows []*qbtypes.RawRow

	totalRows := uint64(0)
	totalBytes := uint64(0)
	start := time.Now()

	// Check if filter contains trace_id(s) and optimize time range if needed.
	// Applies to both traces (the listing this branch was built for) and logs
	// (which carry trace_id and benefit from the same clamp before bucketing).
	if q.spec.Signal == telemetrytypes.SignalTraces || q.spec.Signal == telemetrytypes.SignalLogs {
		var overlap bool
		var warning string
		fromMS, toMS, overlap, warning = q.narrowWindowByTraceID(ctx, fromMS, toMS)
		if !overlap {
			res := &qbtypes.Result{
				Type: qbtypes.RequestTypeRaw,
				Value: &qbtypes.RawData{
					QueryName: q.spec.Name,
				},
				Stats: qbtypes.ExecStats{
					DurationMS: uint64(time.Since(start).Milliseconds()),
				},
			}
			if warning != "" {
				res.Warnings = []string{warning}
			}
			return res, nil
		}
	}

	// Get buckets and reverse them for ascending order
	buckets := makeBuckets(fromMS, toMS)
	if isAsc {
		// Reverse the buckets for ascending order
		for i, j := 0, len(buckets)-1; i < j; i, j = i+1, j-1 {
			buckets[i], buckets[j] = buckets[j], buckets[i]
		}
	}

	var warnings []string
	var warningsDocURL string

	// Cumulative across visited buckets: the budget bounds the whole query's per-shard
	// scan, not each bucket independently.
	var estimatedScan int64

	// Buckets still running when the page is filled are not needed.
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()

	for next := 0; next < len(buckets) && len(rows) < reqLimit; {
		batch := buckets[next : next+listBatchSize(buckets, next, len(rows), reqLimit-len(rows), offsetLeft)]
		q.spec.Offset = offsetLeft
		q.spec.Limit = reqLimit - len(rows)

		// The builder may change the spec it is given, so only the execution is concurrent.
		pending := make([]chan listBucketResult, 0, len(batch))
		for _, r := range batch {
			stmt, err := q.stmtBuilder.Build(ctx, q.orgID, r.fromNS/1e6, r.toNS/1e6, q.kind, q.spec, q.variables)
			if err != nil {
				return nil, err
			}
			warnings = stmt.Warnings
			warningsDocURL = stmt.WarningsDocURL
			if stmt.CostGuard != nil && stmt.CostGuard.MaxScanRows > 0 && len(pending) > 0 {
				// A guarded bucket spends its budget only once the buckets before it have not filled the page.
				break
			}
			rowsEst, guarded, err := q.estimateRows(ctx, stmt)
			if err != nil {
				return nil, err
			}
			if guarded {
				estimatedScan += rowsEst
				if budget := stmt.CostGuard.MaxScanRows; estimatedScan > budget {
					return nil, errors.NewInvalidInputf(errors.CodeInvalidInput,
						"This query would scan about %d rows per shard across the time range, over the per-shard limit of %d", estimatedScan, budget).
						WithSuggestions(costGuardSuggestions(stmt.CostGuard.Warning)...)
				}
			}

			done := make(chan listBucketResult, 1)
			pending = append(pending, done)
			go func() {
				// Execute with proper context for partial value detection
				res, err := q.executeWithContext(ctx, stmt.Query, stmt.Args)
				done <- listBucketResult{result: res, err: err}
			}()
		}
		next += len(pending)

		for i, done := range pending {
			bucket := <-done
			if bucket.err != nil {
				return nil, bucket.err
			}
			totalRows += bucket.result.Stats.RowsScanned
			totalBytes += bucket.result.Stats.BytesScanned

			rawRows := bucket.result.Value.(*qbtypes.RawData).Rows
			if len(rawRows) > 0 {
				offsetLeft = 0
			} else if offsetLeft > 0 && next < len(buckets) {
				skipped, stats, err := q.countListRows(ctx, batch[i], offsetLeft)
				if err != nil {
					return nil, err
				}
				totalRows += stats.RowsScanned
				totalBytes += stats.BytesScanned
				offsetLeft -= skipped
			}

			rows = append(rows, rawRows[:min(len(rawRows), reqLimit-len(rows))]...)
			if len(rows) >= reqLimit { // page filled
				break
			}
		}
	}

	nextCursor := ""
	if len(rows) == reqLimit {
		lastTS := rows[len(rows)-1].Timestamp.UnixMilli()
		nextCursor = encodeCursor(lastTS)
	}

	return &qbtypes.Result{
		Type: qbtypes.RequestTypeRaw,
		Value: &qbtypes.RawData{
			QueryName:  q.spec.Name,
			Rows:       rows,
			NextCursor: nextCursor,
		},
		Warnings:       warnings,
		WarningsDocURL: warningsDocURL,
		Stats: qbtypes.ExecStats{
			RowsScanned:  totalRows,
			BytesScanned: totalBytes,
			DurationMS:   uint64(time.Since(start).Milliseconds()),
		},
	}, nil
}

type listBucketResult struct {
	result *qbtypes.Result
	err    error
}

// countListRows counts the rows of the list in a bucket, up to limit. A bucket with
// fewer rows than the offset returns none, which does not say how many it skipped.
func (q *builderQuery[T]) countListRows(ctx context.Context, bucket tsRange, limit int) (count int, stats qbtypes.ExecStats, err error) {
	spec := q.spec
	spec.Offset = 0
	spec.Limit = limit

	stmt, err := q.stmtBuilder.Build(ctx, q.orgID, bucket.fromNS/1e6, bucket.toNS/1e6, q.kind, spec, q.variables)
	if err != nil {
		return 0, qbtypes.ExecStats{}, err
	}

	result, err := q.executeWithContext(ctx, "SELECT count() AS list_rows FROM ("+stmt.Query+")", stmt.Args)
	if err != nil {
		return 0, qbtypes.ExecStats{}, err
	}

	for _, row := range result.Value.(*qbtypes.RawData).Rows {
		listRows, _ := row.Data["list_rows"].(uint64)
		count = int(listRows)
	}
	return count, result.Stats, nil
}

// listBatchSize returns how many of the buckets from next on to query at once: as many as
// it takes to find the rows still needed, if the buckets before were representative.
func listBatchSize(buckets []tsRange, next int, found int, need int, offsetLeft int) int {
	// Rows are skipped in order, so how many a bucket has to skip depends on the one before.
	if next == 0 || offsetLeft > 0 {
		return 1
	}

	var searchedNS uint64
	for _, bucket := range buckets[:next] {
		searchedNS += bucket.toNS - bucket.fromNS
	}
	rowsPerNS := float64(found) / float64(searchedNS)

	size, expected := 0, 0.0
	for _, bucket := range buckets[next:] {
		if size == maxConcurrentListBuckets || expected >= float64(need) {
			break
		}
		expected += rowsPerNS * float64(bucket.toNS-bucket.fromNS)
		size++
	}
	return size
}

func encodeCursor(tsMilli int64) string {
	return base64.StdEncoding.EncodeToString([]byte(strconv.FormatInt(tsMilli, 10)))
}

func decodeCursor(cur string) (int64, error) {
	b, err := base64.StdEncoding.DecodeString(cur)
	if err != nil {
		return 0, err
	}
	return strconv.ParseInt(string(b), 10, 64)
}
