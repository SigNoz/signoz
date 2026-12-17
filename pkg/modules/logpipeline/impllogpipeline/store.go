package impllogpipeline

import (
	"context"

	"github.com/SigNoz/signoz/pkg/errors"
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
