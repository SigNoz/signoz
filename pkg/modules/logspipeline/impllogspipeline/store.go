package impllogspipeline

import (
	"context"
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/parser/filterquery/sqlcompiler"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/types/logpipelinetypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/uptrace/bun/dialect"
)

type store struct {
	sqlstore sqlstore.SQLStore
}

func NewStore(sqlstore sqlstore.SQLStore) logpipelinetypes.Store {
	return &store{sqlstore: sqlstore}
}

func (store *store) RunInTx(ctx context.Context, orgID valuer.UUID, cb func(ctx context.Context) error) error {
	return store.sqlstore.RunInTxCtx(ctx, nil, func(ctx context.Context) error {
		// SQLite runs one write transaction at a time and has no row locks.
		if store.sqlstore.BunDBCtx(ctx).Dialect().Name() != dialect.SQLite {
			var lockedID string
			err := store.
				sqlstore.
				BunDBCtx(ctx).
				NewSelect().
				Table("organizations").
				Column("id").
				Where("id = ?", orgID).
				For("NO KEY UPDATE").
				Scan(ctx, &lockedID)
			if err != nil {
				return errors.WrapInternalf(err, errors.CodeInternal, "error in locking the log pipelines of the organization")
			}
		}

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

func (store *store) Update(ctx context.Context, pipeline *logpipelinetypes.LogPipeline) error {
	_, err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewUpdate().
		Model(pipeline).
		ExcludeColumn("id", "org_id", "name", "created_at", "created_by").
		Where("org_id = ?", pipeline.OrgID).
		Where("id = ?", pipeline.ID).
		Exec(ctx)
	if err != nil {
		return store.sqlstore.WrapAlreadyExistsErrf(err, logpipelinetypes.ErrCodeLogPipelineNameTaken, "log pipeline with name %s already exists", pipeline.Name)
	}

	return nil
}

func (store *store) Delete(ctx context.Context, orgID valuer.UUID, id valuer.UUID) error {
	_, err := store.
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

	return nil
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
