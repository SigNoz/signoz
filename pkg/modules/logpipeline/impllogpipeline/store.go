package impllogpipeline

import (
	"context"
	"database/sql"
	"strings"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/parser/filterquery/sqlcompiler"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/types/logpipelinetypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

const v1ElementType = "log_pipelines"

type store struct {
	sqlstore sqlstore.SQLStore
}

func NewStore(sqlstore sqlstore.SQLStore) logpipelinetypes.Store {
	return &store{sqlstore: sqlstore}
}

func (store *store) RunInTx(ctx context.Context, cb func(ctx context.Context) error) error {
	return store.sqlstore.RunInTxCtx(ctx, nil, cb)
}

func (store *store) Create(ctx context.Context, pipeline *logpipelinetypes.LogPipeline) error {
	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewInsert().
		Model(pipeline).
		Value("position", "(SELECT COALESCE(MAX(position), -1) + 1 FROM log_pipeline WHERE org_id = ?)", pipeline.OrgID).
		Returning("*").
		Scan(ctx)
	if err != nil {
		return store.sqlstore.WrapAlreadyExistsErrf(err, logpipelinetypes.ErrCodeLogPipelineNameTaken, "log pipeline with name %s already exists", pipeline.Name)
	}

	return nil
}

func (store *store) Get(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*logpipelinetypes.LogPipeline, error) {
	pipeline := new(logpipelinetypes.LogPipeline)
	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(pipeline).
		Where("org_id = ?", orgID).
		Where("id = ?", id).
		Scan(ctx)
	if err != nil {
		return nil, store.sqlstore.WrapNotFoundErrf(err, logpipelinetypes.ErrCodeLogPipelineNotFound, "log pipeline %s not found", id.StringValue())
	}

	return pipeline, nil
}

func (store *store) List(ctx context.Context, orgID valuer.UUID, params *logpipelinetypes.ListLogPipelinesParams) ([]*logpipelinetypes.LogPipeline, int64, error) {
	compiled, err := store.compileListFilter(params.Query)
	if err != nil {
		return nil, 0, err
	}

	type listedLogPipeline struct {
		*logpipelinetypes.LogPipeline `bun:",extend"`

		Total int64 `bun:"total"`
	}

	rows := make([]*listedLogPipeline, 0)

	query := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(&rows).
		ColumnExpr("*").
		ColumnExpr("COUNT(*) OVER () AS total").
		Where("org_id = ?", orgID)

	if !compiled.IsEmpty() {
		query = query.Where(compiled.SQL, compiled.Args...)
	}

	query = query.
		OrderExpr("position ASC").
		OrderExpr("id ASC").
		Limit(params.Limit).
		Offset(params.Offset)

	if err := query.Scan(ctx); err != nil {
		return nil, 0, errors.WrapInternalf(err, errors.CodeInternal, "error in listing log pipelines")
	}

	var total int64
	if len(rows) > 0 {
		total = rows[0].Total
	} else if params.Offset > 0 {
		matches, err := query.Count(ctx)
		if err != nil {
			return nil, 0, errors.WrapInternalf(err, errors.CodeInternal, "error in counting log pipelines")
		}

		total = int64(matches)
	}

	pipelines := make([]*logpipelinetypes.LogPipeline, len(rows))
	for index, row := range rows {
		pipelines[index] = row.LogPipeline
	}

	return pipelines, total, nil
}

func (store *store) ListByOrgID(ctx context.Context, orgID valuer.UUID) ([]*logpipelinetypes.LogPipeline, error) {
	pipelines := make([]*logpipelinetypes.LogPipeline, 0)
	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(&pipelines).
		Where("org_id = ?", orgID).
		Order("position ASC", "id ASC").
		Scan(ctx)
	if err != nil {
		return nil, errors.WrapInternalf(err, errors.CodeInternal, "error in listing log pipelines")
	}

	return pipelines, nil
}

func (store *store) Update(ctx context.Context, pipeline *logpipelinetypes.LogPipeline, previousUpdatedAt time.Time, columns ...string) error {
	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewUpdate().
		Model(pipeline).
		Column(append(columns, "updated_at", "updated_by")...).
		Where("org_id = ?", pipeline.OrgID).
		Where("id = ?", pipeline.ID).
		Where("updated_at = ?", previousUpdatedAt.UTC()).
		Returning("*").
		Scan(ctx)
	if errors.Is(err, sql.ErrNoRows) {
		if _, err := store.Get(ctx, pipeline.OrgID, pipeline.ID); err != nil {
			return err
		}

		return logpipelinetypes.NewErrLogPipelineStale(pipeline.ID)
	}
	if err != nil {
		return errors.WrapInternalf(err, errors.CodeInternal, "error in updating log pipeline")
	}

	return nil
}

func (store *store) UpdatePositionByOrgID(ctx context.Context, orgID valuer.UUID, updatable *logpipelinetypes.UpdatableLogPipelinePosition) error {
	return store.sqlstore.RunInTxCtx(ctx, nil, func(ctx context.Context) error {
		pipelines, err := store.ListByOrgID(ctx, orgID)
		if err != nil {
			return err
		}

		moves, err := updatable.Apply(pipelines)
		if err != nil {
			return err
		}
		if len(moves) == 0 {
			return nil
		}

		return store.updatePositions(ctx, orgID, moves)
	})
}

func (store *store) Delete(ctx context.Context, orgID valuer.UUID, id valuer.UUID) error {
	result, err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewDelete().
		Model((*logpipelinetypes.LogPipeline)(nil)).
		Where("org_id = ?", orgID).
		Where("id = ?", id).
		Exec(ctx)
	if err != nil {
		return errors.WrapInternalf(err, errors.CodeInternal, "error in deleting log pipeline")
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return errors.WrapInternalf(err, errors.CodeInternal, "error in deleting log pipeline")
	}
	if rowsAffected == 0 {
		return errors.Newf(errors.TypeNotFound, logpipelinetypes.ErrCodeLogPipelineNotFound, "log pipeline %s not found", id.StringValue())
	}

	return nil
}

func (store *store) CountV1(ctx context.Context, orgID valuer.UUID) (int, int, error) {
	latestVersion := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		TableExpr("agent_config_version").
		ColumnExpr("MAX(version)").
		Where("org_id = ?", orgID).
		Where("element_type = ?", v1ElementType)

	var result struct {
		Total   int `bun:"total"`
		Enabled int `bun:"enabled_count"`
	}
	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		TableExpr("agent_config_element AS e").
		Join("JOIN agent_config_version AS v ON v.id = e.version_id").
		Join("JOIN pipelines AS p ON p.id = e.element_id").
		Where("v.org_id = ?", orgID).
		Where("v.element_type = ?", v1ElementType).
		Where("v.version = (?)", latestVersion).
		ColumnExpr("COUNT(*) AS total").
		ColumnExpr("SUM(CASE WHEN p.enabled THEN 1 ELSE 0 END) AS enabled_count").
		Scan(ctx, &result)
	if err != nil {
		return 0, 0, errors.WrapInternalf(err, errors.CodeInternal, "error in counting v1 log pipelines")
	}

	return result.Total, result.Enabled, nil
}

func (store *store) updatePositions(ctx context.Context, orgID valuer.UUID, moves []*logpipelinetypes.LogPipelineMove) error {
	values := store.
		sqlstore.
		BunDBCtx(ctx).
		NewValues(&moves).
		Column("id", "from_position", "to_position")

	result, err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewUpdate().
		With("moves", values).
		Model((*logpipelinetypes.LogPipeline)(nil)).
		TableExpr("moves").
		Set("position = moves.to_position").
		Where("log_pipeline.org_id = ?", orgID).
		Where("log_pipeline.id = moves.id").
		Where("log_pipeline.position = moves.from_position").
		Exec(ctx)
	if err != nil {
		return errors.WrapInternalf(err, errors.CodeInternal, "error in moving log pipelines")
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return errors.WrapInternalf(err, errors.CodeInternal, "error in moving log pipelines")
	}
	if rowsAffected != int64(len(moves)) {
		return logpipelinetypes.NewErrLogPipelinePositionStale()
	}

	return nil
}

func (store *store) compileListFilter(query string) (*sqlcompiler.Compiled, error) {
	compiled, errs := sqlcompiler.Compile(query, store.sqlstore.Formatter(), newLogPipelineFieldResolver())
	if len(errs) > 0 {
		return nil, errors.NewInvalidInputf(logpipelinetypes.ErrCodeLogPipelineListFilterInvalid, "invalid filter query: %s", strings.Join(errs, "; "))
	}

	return compiled, nil
}
