package implderivedmetric

import (
	"context"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/types/derivedmetrictypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type store struct {
	sqlstore sqlstore.SQLStore
}

func NewStore(sqlstore sqlstore.SQLStore) derivedmetrictypes.Store {
	return &store{sqlstore: sqlstore}
}

func (store *store) Create(ctx context.Context, definition *derivedmetrictypes.Definition) error {
	res, err := store.sqlstore.
		BunDBCtx(ctx).
		NewInsert().
		Model(definition).
		On("CONFLICT (org_id, name) DO NOTHING").
		Exec(ctx)
	if err != nil {
		return err
	}

	rowsAffected, err := res.RowsAffected()
	if err != nil {
		return err
	}
	if rowsAffected == 0 {
		return errors.Newf(errors.TypeAlreadyExists, derivedmetrictypes.ErrCodeDerivedMetricAlreadyExists, "a derived metric named %q already exists", definition.Name)
	}
	return nil
}

func (store *store) Get(ctx context.Context, orgID valuer.UUID, name string) (*derivedmetrictypes.Definition, error) {
	definition := new(derivedmetrictypes.Definition)
	err := store.sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(definition).
		Where("org_id = ?", orgID).
		Where("name = ?", name).
		Scan(ctx)
	if err != nil {
		return nil, store.sqlstore.WrapNotFoundErrf(err, derivedmetrictypes.ErrCodeDerivedMetricNotFound, "no derived metric named %q", name)
	}
	return definition, nil
}

func (store *store) ListActive(ctx context.Context, orgID valuer.UUID) ([]*derivedmetrictypes.Definition, error) {
	definitions := make([]*derivedmetrictypes.Definition, 0)
	err := store.sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(&definitions).
		Where("org_id = ?", orgID).
		Where("deleted_at IS NULL").
		Order("name ASC").
		Scan(ctx)
	if err != nil {
		return nil, err
	}
	return definitions, nil
}

func (store *store) Update(ctx context.Context, definition *derivedmetrictypes.Definition) error {
	_, err := store.sqlstore.
		BunDBCtx(ctx).
		NewUpdate().
		Model(definition).
		WherePK().
		Where("org_id = ?", definition.OrgID).
		Exec(ctx)
	return err
}
