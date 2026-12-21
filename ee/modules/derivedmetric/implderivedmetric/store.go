package implderivedmetric

import (
	"context"
	"strings"

	"github.com/uptrace/bun"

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

func (store *store) Get(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*derivedmetrictypes.Definition, error) {
	definition := new(derivedmetrictypes.Definition)
	err := store.sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(definition).
		Where("org_id = ?", orgID).
		Where("id = ?", id).
		Scan(ctx)
	if err != nil {
		return nil, store.sqlstore.WrapNotFoundErrf(err, derivedmetrictypes.ErrCodeDerivedMetricNotFound, "no derived metric with id %q", id.StringValue())
	}
	return definition, nil
}

func (store *store) List(ctx context.Context, orgID valuer.UUID, params *derivedmetrictypes.ListDefinitionsParams) ([]*derivedmetrictypes.Definition, int64, error) {
	type listedDefinition struct {
		*derivedmetrictypes.Definition `bun:",extend"`

		Total int64 `bun:"total"`
	}

	rows := make([]*listedDefinition, 0)
	direction := strings.ToUpper(params.Order.StringValue())
	query := store.sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(&rows).
		ColumnExpr("*").
		ColumnExpr("COUNT(*) OVER () AS total").
		Where("org_id = ?", orgID).
		Where("deleted_at IS NULL").
		OrderExpr(params.Sort.StringValue() + " " + direction).
		OrderExpr("id " + direction).
		Limit(params.Limit).
		Offset(params.Offset)
	if err := query.Scan(ctx); err != nil {
		return nil, 0, err
	}

	// A page past the end has no rows to carry the total, so count again.
	var total int64
	if len(rows) > 0 {
		total = rows[0].Total
	} else if params.Offset > 0 {
		matches, err := query.Count(ctx)
		if err != nil {
			return nil, 0, err
		}
		total = int64(matches)
	}

	definitions := make([]*derivedmetrictypes.Definition, len(rows))
	for index, row := range rows {
		definitions[index] = row.Definition
	}
	return definitions, total, nil
}

func (store *store) ListActive(ctx context.Context, orgID valuer.UUID) ([]*derivedmetrictypes.Definition, error) {
	definitions := make([]*derivedmetrictypes.Definition, 0)
	err := store.sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(&definitions).
		Where("org_id = ?", orgID).
		Where("deleted_at IS NULL").
		OrderExpr("created_at ASC").
		OrderExpr("id ASC").
		Scan(ctx)
	if err != nil {
		return nil, err
	}
	return definitions, nil
}

func (store *store) ListByNames(ctx context.Context, orgID valuer.UUID, names []string) ([]*derivedmetrictypes.Definition, error) {
	definitions := make([]*derivedmetrictypes.Definition, 0, len(names))
	if len(names) == 0 {
		return definitions, nil
	}

	err := store.sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(&definitions).
		Where("org_id = ?", orgID).
		Where("name IN (?)", bun.In(names)).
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
