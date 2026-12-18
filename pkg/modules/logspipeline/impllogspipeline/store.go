package impllogspipeline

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

type store struct {
	sqlstore sqlstore.SQLStore
}

func NewStore(sqlstore sqlstore.SQLStore) logpipelinetypes.Store {
	return &store{sqlstore: sqlstore}
}

func (store *store) RunInTx(ctx context.Context, cb func(ctx context.Context) error) error {
	return store.sqlstore.RunInTxCtx(ctx, nil, func(ctx context.Context) error {
		return cb(ctx)
	})
}

func (store *store) Create(ctx context.Context, pipeline *logpipelinetypes.LogPipeline) error {
	_, err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewInsert().
		Model(pipeline).
		Exec(ctx)
	if err != nil {
		return store.sqlstore.WrapAlreadyExistsErrf(err, logpipelinetypes.ErrCodeLogPipelineNameTaken, "log pipeline with name %s already exists", pipeline.Name)
	}

	return nil
}

func (store *store) Append(ctx context.Context, pipeline *logpipelinetypes.LogPipeline) error {
	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewInsert().
		Model(pipeline).
		Value("position", "(SELECT COUNT(*) FROM log_pipeline WHERE org_id = ?)", pipeline.OrgID).
		Returning("position").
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

func (store *store) List(ctx context.Context, orgID valuer.UUID) ([]*logpipelinetypes.LogPipeline, error) {
	pipelines := make([]*logpipelinetypes.LogPipeline, 0)
	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(&pipelines).
		Where("org_id = ?", orgID).
		Order("position ASC").
		Scan(ctx)
	if err != nil {
		return nil, errors.WrapInternalf(err, errors.CodeInternal, "error in listing log pipelines")
	}

	return pipelines, nil
}

func (store *store) ListPage(ctx context.Context, orgID valuer.UUID, params *logpipelinetypes.ListLogPipelinesParams) ([]*logpipelinetypes.LogPipeline, int64, error) {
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

func (store *store) UpdatePosition(ctx context.Context, pipeline *logpipelinetypes.LogPipeline) error {
	_, err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewUpdate().
		Model(pipeline).
		Column("position").
		Where("org_id = ?", pipeline.OrgID).
		Where("id = ?", pipeline.ID).
		Exec(ctx)
	if err != nil {
		return errors.WrapInternalf(err, errors.CodeInternal, "error in moving log pipeline")
	}

	return nil
}

func (store *store) Delete(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (int, error) {
	var position int
	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewDelete().
		Model((*logpipelinetypes.LogPipeline)(nil)).
		Where("org_id = ?", orgID).
		Where("id = ?", id).
		Returning("position").
		Scan(ctx, &position)
	if err != nil {
		return 0, store.sqlstore.WrapNotFoundErrf(err, logpipelinetypes.ErrCodeLogPipelineNotFound, "log pipeline %s not found", id.StringValue())
	}

	return position, nil
}

func (store *store) ShiftPositions(ctx context.Context, orgID valuer.UUID, from int, delta int) error {
	_, err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewUpdate().
		Model((*logpipelinetypes.LogPipeline)(nil)).
		Set("position = position + ?", delta).
		Where("org_id = ?", orgID).
		Where("position >= ?", from).
		Exec(ctx)
	if err != nil {
		return errors.WrapInternalf(err, errors.CodeInternal, "error in moving log pipelines")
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
