package implauthclient

import (
	"context"
	"log/slog"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/global"
	"github.com/SigNoz/signoz/pkg/modules/authclient"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type module struct {
	store        authtypes.AuthClientStore
	config       authclient.Config
	templateData authtypes.AuthClientTemplateData
}

func NewModule(store authtypes.AuthClientStore, config authclient.Config, globalConfig global.Config, providerSettings factory.ProviderSettings) authclient.Module {
	settings := factory.NewScopedProviderSettings(providerSettings, "github.com/SigNoz/signoz/pkg/modules/authclient/implauthclient")
	templateData := authtypes.NewAuthClientTemplateData(globalConfig.MCPURL)

	if globalConfig.MCPURL != nil {
		if _, err := authtypes.NewAuthClientRedirectURI(templateData.MCPURL); err != nil {
			settings.Logger().WarnContext(context.Background(), "global::mcp_url cannot be used as an oauth redirect target, users cannot sign in through the mcp server", slog.String("mcp_url", globalConfig.MCPURL.Redacted()))
		}
	}

	return &module{store: store, config: config, templateData: templateData}
}

func (module *module) List(ctx context.Context, orgID valuer.UUID, params *authtypes.ListAuthClientsParams) ([]*authtypes.AuthClient, int64, error) {
	storables, total, err := module.store.List(ctx, orgID, params)
	if err != nil {
		return nil, 0, err
	}

	clients, err := authtypes.NewAuthClientsFromStorables(storables, module.templateData)
	if err != nil {
		return nil, 0, err
	}

	return clients, total, nil
}

func (module *module) Get(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*authtypes.AuthClient, error) {
	storable, err := module.store.Get(ctx, orgID, id)
	if err != nil {
		return nil, err
	}

	return authtypes.NewAuthClientFromStorable(storable, module.templateData)
}

func (module *module) GetByOrgIDAndClientID(ctx context.Context, orgID valuer.UUID, clientID string) (*authtypes.AuthClient, error) {
	storable, err := module.store.GetByOrgIDAndClientID(ctx, orgID, clientID)
	if err != nil {
		return nil, err
	}

	return authtypes.NewAuthClientFromStorable(storable, module.templateData)
}

func (module *module) ListByClientID(ctx context.Context, clientID string) ([]*authtypes.AuthClient, error) {
	storables, err := module.store.ListByClientID(ctx, clientID)
	if err != nil {
		return nil, err
	}

	return authtypes.NewAuthClientsFromStorables(storables, module.templateData)
}

func (module *module) CreateManaged(ctx context.Context, orgID valuer.UUID) error {
	storables, err := authtypes.NewManagedAuthClients(module.config.Domain, orgID)
	if err != nil {
		return err
	}

	for _, storable := range storables {
		if err := module.store.Create(ctx, storable); err != nil {
			return err
		}
	}

	return nil
}

func (module *module) Create(_ context.Context, _ valuer.UUID, _ *authtypes.PostableAuthClient) (*authtypes.AuthClient, error) {
	return nil, errors.New(errors.TypeUnsupported, authtypes.ErrCodeAuthClientUnsupported, "creating auth clients is not supported")
}

func (module *module) Update(_ context.Context, _ valuer.UUID, _ valuer.UUID, _ *authtypes.UpdatableAuthClient) error {
	return errors.New(errors.TypeUnsupported, authtypes.ErrCodeAuthClientUnsupported, "updating auth clients is not supported")
}

func (module *module) Delete(_ context.Context, _ valuer.UUID, _ valuer.UUID) error {
	return errors.New(errors.TypeUnsupported, authtypes.ErrCodeAuthClientUnsupported, "deleting auth clients is not supported")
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
