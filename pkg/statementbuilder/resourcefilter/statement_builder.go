package resourcefilter

import (
	"context"
	"fmt"
	"log/slog"
	"time"

	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/flagger"
	"github.com/SigNoz/signoz/pkg/querybuilder"
	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/huandu/go-sqlbuilder"
)

// resourceFilterStatementBuilder builds resource fingerprint filter CTEs.
type resourceFilterStatementBuilder[T any] struct {
	logger        *slog.Logger
	dbName        string
	tableName     string
	storage       qbtypes.Storage
	metadataStore telemetrytypes.MetadataStore
	signal        telemetrytypes.Signal
	source        telemetrytypes.Source
	flagger       flagger.Flagger

	fullTextColumn *telemetrytypes.TelemetryFieldKey
}

// Ensure interface compliance at compile time.
var (
	_ qbtypes.StatementBuilder[qbtypes.TraceAggregation] = (*resourceFilterStatementBuilder[qbtypes.TraceAggregation])(nil)
	_ qbtypes.StatementBuilder[qbtypes.LogAggregation]   = (*resourceFilterStatementBuilder[qbtypes.LogAggregation])(nil)
)

func New[T any](
	settings factory.ProviderSettings,
	dbName string,
	tableName string,
	signal telemetrytypes.Signal,
	source telemetrytypes.Source,
	metadataStore telemetrytypes.MetadataStore,
	fullTextColumn *telemetrytypes.TelemetryFieldKey,
	fl flagger.Flagger,
) *resourceFilterStatementBuilder[T] {
	set := factory.NewScopedProviderSettings(settings, "github.com/SigNoz/signoz/pkg/statementbuilder/resourcefilter")
	return &resourceFilterStatementBuilder[T]{
		logger:         set.Logger(),
		dbName:         dbName,
		tableName:      tableName,
		storage:        newStorage(),
		metadataStore:  metadataStore,
		signal:         signal,
		source:         source,
		flagger:        fl,
		fullTextColumn: fullTextColumn,
	}
}

func (b *resourceFilterStatementBuilder[T]) getKeySelectors(query qbtypes.QueryBuilderQuery[T], start, end uint64) []*telemetrytypes.FieldKeySelector {
	var keySelectors []*telemetrytypes.FieldKeySelector

	if query.Filter != nil && query.Filter.Expression != "" {
		whereClauseSelectors := querybuilder.QueryStringToKeysSelectors(query.Filter.Expression)
		keySelectors = append(keySelectors, whereClauseSelectors...)
	}

	// exclude out the body related key selectors
	filteredKeySelectors := []*telemetrytypes.FieldKeySelector{}
	startUnixMilli := int64(start / uint64(time.Millisecond))
	endUnixMilli := int64((end + uint64(time.Millisecond) - 1) / uint64(time.Millisecond))
	for idx := range keySelectors {
		if keySelectors[idx].FieldContext == telemetrytypes.FieldContextBody {
			continue
		}
		keySelectors[idx].Signal = b.signal
		keySelectors[idx].Source = b.source
		keySelectors[idx].SelectorMatchType = telemetrytypes.FieldSelectorMatchTypeExact
		keySelectors[idx].StartUnixMilli = startUnixMilli
		keySelectors[idx].EndUnixMilli = endUnixMilli
		filteredKeySelectors = append(filteredKeySelectors, keySelectors[idx])
	}

	return filteredKeySelectors
}

// Build builds a SQL query based on the given parameters.
func (b *resourceFilterStatementBuilder[T]) Build(
	ctx context.Context,
	orgID valuer.UUID,
	start uint64,
	end uint64,
	requestType qbtypes.RequestType,
	query qbtypes.QueryBuilderQuery[T],
	variables map[string]qbtypes.VariableItem,
) (*qbtypes.Statement, error) {
	stmt, _, err := b.build(ctx, orgID, start, end, query, variables)
	return stmt, err
}

// build also returns the keys that the filter was resolved with.
func (b *resourceFilterStatementBuilder[T]) build(
	ctx context.Context,
	orgID valuer.UUID,
	start uint64,
	end uint64,
	query qbtypes.QueryBuilderQuery[T],
	variables map[string]qbtypes.VariableItem,
) (*qbtypes.Statement, map[string][]*telemetrytypes.TelemetryFieldKey, error) {
	q := sqlbuilder.NewSelectBuilder()
	q.Select("fingerprint")
	q.From(fmt.Sprintf("%s.%s", b.dbName, b.tableName))

	keySelectors := querybuilder.ExpandKeySelectorsForFamilies(ctx, orgID, b.flagger, b.getKeySelectors(query, start, end))
	keys, _, err := b.metadataStore.GetKeysMulti(ctx, orgID, keySelectors)
	if err != nil {
		return nil, nil, err
	}

	isNoOp, err := b.addConditions(ctx, orgID, q, start, end, query, keys, variables)
	if err != nil {
		return nil, nil, err
	}
	if isNoOp {
		return nil, nil, nil
	}

	// Group by fingerprint instead of using DISTINCT; on ClickHouse GROUP BY
	// parallelizes across multiple threads and is faster for deduplication.
	q.GroupBy("fingerprint")

	stmt, args := q.BuildWithFlavor(sqlbuilder.ClickHouse)
	return &qbtypes.Statement{
		Query: stmt,
		Args:  args,
	}, keys, nil
}

// BuildCount returns a statement that counts the distinct fingerprints matching
// the resource filter. Returns (nil, nil) when the filter is a no-op.
func (b *resourceFilterStatementBuilder[T]) BuildCount(
	ctx context.Context,
	orgID valuer.UUID,
	start uint64,
	end uint64,
	query qbtypes.QueryBuilderQuery[T],
	variables map[string]qbtypes.VariableItem,
) (*qbtypes.Statement, error) {
	inner, err := b.Build(ctx, orgID, start, end, qbtypes.RequestTypeRaw, query, variables)
	if err != nil || inner == nil {
		return nil, err
	}
	return &qbtypes.Statement{
		Query: fmt.Sprintf("SELECT count() FROM (%s)", inner.Query),
		Args:  inner.Args,
	}, nil
}

// addConditions adds both filter and time conditions to the query.
// Returns true (isNoOp) when the filter expression evaluated to no resource conditions,
// meaning the CTE would select all fingerprints and should be skipped entirely.
func (b *resourceFilterStatementBuilder[T]) addConditions(
	ctx context.Context,
	orgID valuer.UUID,
	sb *sqlbuilder.SelectBuilder,
	start, end uint64,
	query qbtypes.QueryBuilderQuery[T],
	keys map[string][]*telemetrytypes.TelemetryFieldKey,
	variables map[string]qbtypes.VariableItem,
) (bool, error) {

	// Add filter condition if present
	if query.Filter != nil && query.Filter.Expression != "" {

		// warnings would be encountered as part of the main condition already
		filterWhereClause, err := querybuilder.PrepareWhereClause(query.Filter.Expression, b.filterOptions(ctx, orgID, start, end, keys, variables))

		if err != nil {
			return false, err
		}
		if filterWhereClause.IsEmpty() {
			// this means all conditions evaluated to no-op (non-resource fields, unknown keys, skipped full-text/functions)
			// the CTE would select all fingerprints, so skip it entirely
			return true, nil
		}
		sb.AddWhereClause(filterWhereClause.WhereClause)
	} else {
		// No filter expression means we would select all fingerprints — skip the CTE.
		return true, nil
	}

	// Add time filter
	b.addTimeFilter(sb, start, end)
	return false, nil
}

func (b *resourceFilterStatementBuilder[T]) filterOptions(
	ctx context.Context,
	orgID valuer.UUID,
	start, end uint64,
	keys map[string][]*telemetrytypes.TelemetryFieldKey,
	variables map[string]qbtypes.VariableItem,
) querybuilder.FilterExprVisitorOpts {
	return querybuilder.FilterExprVisitorOpts{
		Context:            ctx,
		Query:              querybuilder.NewQueryInfo(ctx, orgID, b.flagger, b.signal, nil, start, end),
		Storage:            b.storage,
		Logger:             b.logger,
		FieldKeys:          keys,
		FullTextColumn:     b.fullTextColumn,
		SkipFullTextFilter: true,
		// the resource-filter storage ignores keys it can't resolve (and
		// skips function calls), so no "key not found" error arises here.
		Variables: variables,
	}
}

// addTimeFilter adds time-based filtering conditions.
func (b *resourceFilterStatementBuilder[T]) addTimeFilter(sb *sqlbuilder.SelectBuilder, start, end uint64) {
	// Convert nanoseconds to seconds and adjust start bucket
	startBucket := start/querybuilder.NsToSeconds - querybuilder.BucketAdjustment
	var endBucket uint64
	if end != 0 {
		endBucket = end / querybuilder.NsToSeconds
	}

	sb.Where(
		sb.GE("seen_at_ts_bucket_start", startBucket),
	)
	if end != 0 {
		sb.Where(
			sb.LE("seen_at_ts_bucket_start", endBucket),
		)
	}
}
