package implauthclient

import (
	"context"
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/global"
	"github.com/SigNoz/signoz/pkg/parser/filterquery/sqlcompiler"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type store struct {
	sqlstore     sqlstore.SQLStore
	templateData authtypes.AuthClientTemplateData
}

func NewStore(sqlstore sqlstore.SQLStore, globalConfig global.Config) authtypes.AuthClientStore {
	return &store{sqlstore: sqlstore, templateData: authtypes.NewAuthClientTemplateData(globalConfig.MCPURL)}
}

func (store *store) Create(ctx context.Context, client *authtypes.AuthClient) error {
	storable, err := authtypes.NewStorableAuthClient(client)
	if err != nil {
		return err
	}

	_, err = store.
		sqlstore.
		BunDBCtx(ctx).
		NewInsert().
		Model(storable).
		Exec(ctx)
	if err != nil {
		return store.sqlstore.WrapAlreadyExistsErrf(err, authtypes.ErrCodeAuthClientAlreadyExists, "auth client with name %s or client id %s already exists", client.Name, client.ClientID)
	}

	return nil
}

func (store *store) CreateManaged(ctx context.Context, clients []*authtypes.StorableAuthClient) error {
	_, err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewInsert().
		Model(&clients).
		Exec(ctx)
	if err != nil {
		return store.sqlstore.WrapAlreadyExistsErrf(err, authtypes.ErrCodeAuthClientAlreadyExists, "managed auth clients already exist")
	}

	return nil
}

func (store *store) Get(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*authtypes.AuthClient, error) {
	storable := new(authtypes.StorableAuthClient)

	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(storable).
		Where("org_id = ?", orgID).
		Where("id = ?", id).
		Scan(ctx)
	if err != nil {
		return nil, store.sqlstore.WrapNotFoundErrf(err, authtypes.ErrCodeAuthClientNotFound, "auth client with id %s and org id %s does not exist", id, orgID)
	}

	return authtypes.NewAuthClientFromStorable(storable, store.templateData)
}

func (store *store) GetByOrgIDAndName(ctx context.Context, orgID valuer.UUID, name string) (*authtypes.AuthClient, error) {
	storable := new(authtypes.StorableAuthClient)

	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(storable).
		Where("org_id = ?", orgID).
		Where("name = ?", name).
		Scan(ctx)
	if err != nil {
		return nil, store.sqlstore.WrapNotFoundErrf(err, authtypes.ErrCodeAuthClientNotFound, "auth client with name %s and org id %s does not exist", name, orgID)
	}

	return authtypes.NewAuthClientFromStorable(storable, store.templateData)
}

func (store *store) GetByOrgIDAndClientID(ctx context.Context, orgID valuer.UUID, clientID string) (*authtypes.AuthClient, error) {
	storable := new(authtypes.StorableAuthClient)

	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(storable).
		Where("org_id = ?", orgID).
		Where("client_id = ?", clientID).
		Scan(ctx)
	if err != nil {
		return nil, store.sqlstore.WrapNotFoundErrf(err, authtypes.ErrCodeAuthClientNotFound, "auth client with client id %s and org id %s does not exist", clientID, orgID)
	}

	return authtypes.NewAuthClientFromStorable(storable, store.templateData)
}

func (store *store) List(ctx context.Context, orgID valuer.UUID, params *authtypes.ListAuthClientsParams) ([]*authtypes.AuthClient, int64, error) {
	compiled, err := store.compileListFilter(params.Query)
	if err != nil {
		return nil, 0, err
	}

	type listedAuthClient struct {
		*authtypes.StorableAuthClient `bun:",extend"`

		Total int64 `bun:"total"`
	}

	rows := make([]*listedAuthClient, 0)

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

	direction := strings.ToUpper(params.Order.StringValue())
	query = query.
		OrderExpr(params.Sort.StringValue() + " " + direction).
		OrderExpr("id " + direction).
		Limit(params.Limit).
		Offset(params.Offset)

	if err := query.Scan(ctx); err != nil {
		return nil, 0, err
	}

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

	storables := make([]*authtypes.StorableAuthClient, len(rows))
	for index, row := range rows {
		storables[index] = row.StorableAuthClient
	}

	clients, err := authtypes.NewAuthClientsFromStorables(storables, store.templateData)
	if err != nil {
		return nil, 0, err
	}

	return clients, total, nil
}

func (store *store) ListByClientID(ctx context.Context, clientID string) ([]*authtypes.AuthClient, error) {
	storables := make([]*authtypes.StorableAuthClient, 0)

	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(&storables).
		Where("client_id = ?", clientID).
		Order("created_at ASC").
		Scan(ctx)
	if err != nil {
		return nil, err
	}

	return authtypes.NewAuthClientsFromStorables(storables, store.templateData)
}

func (store *store) ListByOrgID(ctx context.Context, orgID valuer.UUID) ([]*authtypes.AuthClient, error) {
	storables := make([]*authtypes.StorableAuthClient, 0)

	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(&storables).
		Where("org_id = ?", orgID).
		Order("created_at ASC").
		Scan(ctx)
	if err != nil {
		return nil, err
	}

	return authtypes.NewAuthClientsFromStorables(storables, store.templateData)
}

func (store *store) Update(ctx context.Context, client *authtypes.AuthClient) error {
	storable, err := authtypes.NewStorableAuthClient(client)
	if err != nil {
		return err
	}

	result, err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewUpdate().
		Model(storable).
		WherePK().
		Where("org_id = ?", client.OrgID).
		Exec(ctx)
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if rowsAffected == 0 {
		return errors.Newf(errors.TypeNotFound, authtypes.ErrCodeAuthClientNotFound, "auth client with id %s and org id %s does not exist", client.ID, client.OrgID)
	}

	return nil
}

func (store *store) Delete(ctx context.Context, orgID valuer.UUID, id valuer.UUID) error {
	result, err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewDelete().
		Model(new(authtypes.StorableAuthClient)).
		Where("org_id = ?", orgID).
		Where("id = ?", id).
		Exec(ctx)
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if rowsAffected == 0 {
		return errors.Newf(errors.TypeNotFound, authtypes.ErrCodeAuthClientNotFound, "auth client with id %s and org id %s does not exist", id, orgID)
	}

	return nil
}

func (store *store) compileListFilter(query string) (*sqlcompiler.Compiled, error) {
	compiled, errs := sqlcompiler.Compile(query, store.sqlstore.Formatter(), newAuthClientFieldResolver())
	if len(errs) > 0 {
		return nil, errors.NewInvalidInputf(authtypes.ErrCodeAuthClientListFilterInvalid, "invalid filter query: %s", strings.Join(errs, "; "))
	}

	return compiled, nil
}
