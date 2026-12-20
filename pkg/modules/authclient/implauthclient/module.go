package implauthclient

import (
	"context"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/modules/authclient"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type module struct {
	store  authtypes.AuthClientStore
	config authclient.Config
}

func NewModule(store authtypes.AuthClientStore, config authclient.Config) authclient.Module {
	return &module{store: store, config: config}
}

func (module *module) ListByOrgID(ctx context.Context, orgID valuer.UUID) ([]*authtypes.AuthClient, error) {
	return module.store.ListByOrgID(ctx, orgID)
}

func (module *module) Get(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*authtypes.AuthClient, error) {
	return module.store.Get(ctx, orgID, id)
}

func (module *module) GetByOrgIDAndClientID(ctx context.Context, orgID valuer.UUID, clientID string) (*authtypes.AuthClient, error) {
	return module.store.GetByOrgIDAndClientID(ctx, orgID, clientID)
}

func (module *module) Create(ctx context.Context, orgID valuer.UUID, postable *authtypes.PostableAuthClient) (*authtypes.AuthClient, error) {
	if _, err := authtypes.NewCustomAuthClient(orgID, postable, module.config.Domain); err != nil {
		return nil, err
	}

	return nil, errors.New(errors.TypeUnsupported, authtypes.ErrCodeAuthClientUnsupported, "custom auth clients are not supported")
}

func (module *module) Update(ctx context.Context, orgID valuer.UUID, id valuer.UUID, updatable *authtypes.UpdatableAuthClient) error {
	client, err := module.store.Get(ctx, orgID, id)
	if err != nil {
		return err
	}

	if client.Type == authtypes.AuthClientTypeCustom {
		return errors.New(errors.TypeUnsupported, authtypes.ErrCodeAuthClientUnsupported, "custom auth clients are not supported")
	}

	if err := client.Update(updatable); err != nil {
		return err
	}

	return module.store.Update(ctx, client)
}

func (module *module) Delete(ctx context.Context, orgID valuer.UUID, id valuer.UUID) error {
	client, err := module.store.Get(ctx, orgID, id)
	if err != nil {
		return err
	}

	if client.Type == authtypes.AuthClientTypeCustom {
		return errors.New(errors.TypeUnsupported, authtypes.ErrCodeAuthClientUnsupported, "custom auth clients are not supported")
	}

	if err := client.ErrIfManaged(); err != nil {
		return err
	}

	return module.store.Delete(ctx, orgID, id)
}

func (module *module) Collect(ctx context.Context, orgID valuer.UUID) (map[string]any, error) {
	clients, err := module.store.ListByOrgID(ctx, orgID)
	if err != nil {
		return nil, err
	}

	stats := make(map[string]any)
	for _, client := range clients {
		key := "authclient." + client.Type.StringValue() + ".count"
		if value, ok := stats[key]; ok {
			stats[key] = value.(int64) + 1
		} else {
			stats[key] = int64(1)
		}
	}

	stats["authclient.count"] = int64(len(clients))

	return stats, nil
}
