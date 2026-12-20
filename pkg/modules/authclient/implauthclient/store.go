package implauthclient

import (
	"context"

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

func (store *store) Get(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*authtypes.AuthClient, error) {
	client := new(authtypes.AuthClient)

	err := store.sqlstore.BunDBCtx(ctx).
		NewSelect().
		Model(client).
		Where("org_id = ?", orgID).
		Where("id = ?", id).
		Scan(ctx)
	if err != nil {
		return nil, store.sqlstore.WrapNotFoundErrf(err, authtypes.ErrCodeAuthClientNotFound, "auth client with id %s does not exist in org %s", id, orgID)
	}

	return client, nil
}

func (store *store) ListByClientID(ctx context.Context, clientID string) ([]*authtypes.AuthClient, error) {
	clients := make([]*authtypes.AuthClient, 0)

	err := store.sqlstore.BunDBCtx(ctx).
		NewSelect().
		Model(&clients).
		Where("client_id = ?", clientID).
		Scan(ctx)
	if err != nil {
		return nil, err
	}

	return clients, nil
}
