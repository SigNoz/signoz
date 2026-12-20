package implauthclient

import (
	"context"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/modules/authclient"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type store struct {
	sqlstore sqlstore.SQLStore
}

func NewStore(sqlstore sqlstore.SQLStore) authclient.Store {
	return &store{sqlstore: sqlstore}
}

func (store *store) Create(ctx context.Context, client *authtypes.AuthClient) error {
	_, err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewInsert().
		Model(client).
		Exec(ctx)
	if err != nil {
		return store.sqlstore.WrapAlreadyExistsErrf(err, authtypes.ErrCodeAuthClientAlreadyExists, "auth client with name %s or client id %s already exists", client.Name, client.ClientID)
	}

	return nil
}

func (store *store) Get(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*authtypes.AuthClient, error) {
	client := new(authtypes.AuthClient)

	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(client).
		Where("org_id = ?", orgID).
		Where("id = ?", id).
		Scan(ctx)
	if err != nil {
		return nil, store.sqlstore.WrapNotFoundErrf(err, authtypes.ErrCodeAuthClientNotFound, "auth client with id %s and org id %s does not exist", id, orgID)
	}

	return client, nil
}

func (store *store) GetByOrgIDAndName(ctx context.Context, orgID valuer.UUID, name string) (*authtypes.AuthClient, error) {
	client := new(authtypes.AuthClient)

	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(client).
		Where("org_id = ?", orgID).
		Where("name = ?", name).
		Scan(ctx)
	if err != nil {
		return nil, store.sqlstore.WrapNotFoundErrf(err, authtypes.ErrCodeAuthClientNotFound, "auth client with name %s and org id %s does not exist", name, orgID)
	}

	return client, nil
}

func (store *store) GetByOrgIDAndClientID(ctx context.Context, orgID valuer.UUID, clientID string) (*authtypes.AuthClient, error) {
	client := new(authtypes.AuthClient)

	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(client).
		Where("org_id = ?", orgID).
		Where("client_id = ?", clientID).
		Scan(ctx)
	if err != nil {
		return nil, store.sqlstore.WrapNotFoundErrf(err, authtypes.ErrCodeAuthClientNotFound, "auth client with client id %s and org id %s does not exist", clientID, orgID)
	}

	return client, nil
}

func (store *store) ListByOrgID(ctx context.Context, orgID valuer.UUID) ([]*authtypes.AuthClient, error) {
	clients := make([]*authtypes.AuthClient, 0)

	err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewSelect().
		Model(&clients).
		Where("org_id = ?", orgID).
		Order("created_at ASC").
		Scan(ctx)
	if err != nil {
		return nil, err
	}

	return clients, nil
}

func (store *store) Update(ctx context.Context, client *authtypes.AuthClient) error {
	result, err := store.
		sqlstore.
		BunDBCtx(ctx).
		NewUpdate().
		Model(client).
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
		Model(new(authtypes.AuthClient)).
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
