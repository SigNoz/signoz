package sqlsnipperstore

import (
	"context"
	"time"

	"github.com/uptrace/bun"

	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/types"
	"github.com/SigNoz/signoz/pkg/types/snippertypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type store struct {
	sqlstore sqlstore.SQLStore
}

func NewStore(sqlstore sqlstore.SQLStore) snippertypes.Store {
	return &store{sqlstore: sqlstore}
}

func (store *store) CreateOrGet(ctx context.Context, snip *snippertypes.Snip) (*snippertypes.Snip, error) {
	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewInsert().
		Model(snip).
		On("CONFLICT (org_id, content_hash) DO UPDATE").
		Set("last_seen_at = EXCLUDED.last_seen_at").
		Set("updated_at = EXCLUDED.updated_at").
		Returning("*").
		Scan(ctx)
	if err != nil {
		return nil, err
	}

	return snip, nil
}

func (store *store) GetByID(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*snippertypes.Snip, error) {
	snip := new(snippertypes.Snip)

	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(snip).
		Where("org_id = ?", orgID).
		Where("id = ?", id).
		Scan(ctx)
	if err != nil {
		return nil, store.sqlstore.WrapNotFoundErrf(err, snippertypes.ErrCodeSnipNotFound, "snip with id %s does not exist", id)
	}

	return snip, nil
}

func (store *store) Update(ctx context.Context, orgID valuer.UUID, snip *snippertypes.Snip) error {
	_, err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewUpdate().
		Model(snip).
		Column("last_seen_at", "updated_at").
		Where("org_id = ?", orgID).
		Where("id = ?", snip.ID).
		Exec(ctx)

	return err
}

func (store *store) ListExpiredIDs(ctx context.Context, orgID valuer.UUID, source snippertypes.Source, lastSeenBefore time.Time, limit int) ([]valuer.UUID, error) {
	if limit <= 0 {
		return nil, nil
	}

	var rows []types.Identifiable
	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model((*snippertypes.Snip)(nil)).
		Column("id").
		Where("org_id = ?", orgID).
		Where("source = ?", source).
		Where("last_seen_at < ?", lastSeenBefore).
		Order("last_seen_at ASC").
		Limit(limit).
		Scan(ctx, &rows)
	if err != nil {
		return nil, err
	}

	ids := make([]valuer.UUID, len(rows))
	for i, row := range rows {
		ids[i] = row.ID
	}

	return ids, nil
}

func (store *store) DeleteMany(ctx context.Context, orgID valuer.UUID, ids []valuer.UUID) error {
	if len(ids) == 0 {
		return nil
	}

	_, err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewDelete().
		Model((*snippertypes.Snip)(nil)).
		Where("org_id = ?", orgID).
		Where("id IN (?)", bun.In(ids)).
		Exec(ctx)

	return err
}
