package implauthclient

import (
	"context"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/global"
	"github.com/SigNoz/signoz/pkg/licensing"
	"github.com/SigNoz/signoz/pkg/modules/authclient"
	pkgimplauthclient "github.com/SigNoz/signoz/pkg/modules/authclient/implauthclient"
	"github.com/SigNoz/signoz/pkg/tokenizer"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type module struct {
	pkgAuthClient authclient.Module
	store         authtypes.AuthClientStore
	config        authclient.Config
	licensing     licensing.Licensing
	tokenizer     tokenizer.Tokenizer
}

func NewModule(store authtypes.AuthClientStore, config authclient.Config, globalConfig global.Config, licensing licensing.Licensing, tokenizer tokenizer.Tokenizer) authclient.Module {
	return &module{
		pkgAuthClient: pkgimplauthclient.NewModule(store, config, globalConfig),
		store:         store,
		config:        config,
		licensing:     licensing,
		tokenizer:     tokenizer,
	}
}

func (module *module) List(ctx context.Context, orgID valuer.UUID, params *authtypes.ListAuthClientsParams) ([]*authtypes.AuthClient, int64, error) {
	return module.pkgAuthClient.List(ctx, orgID, params)
}

func (module *module) Get(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*authtypes.AuthClient, error) {
	return module.pkgAuthClient.Get(ctx, orgID, id)
}

func (module *module) GetByOrgIDAndClientID(ctx context.Context, orgID valuer.UUID, clientID string) (*authtypes.AuthClient, error) {
	return module.pkgAuthClient.GetByOrgIDAndClientID(ctx, orgID, clientID)
}

func (module *module) ListByClientID(ctx context.Context, clientID string) ([]*authtypes.AuthClient, error) {
	return module.pkgAuthClient.ListByClientID(ctx, clientID)
}

func (module *module) CreateManaged(ctx context.Context, orgID valuer.UUID) error {
	return module.pkgAuthClient.CreateManaged(ctx, orgID)
}

func (module *module) Create(ctx context.Context, orgID valuer.UUID, postable *authtypes.PostableAuthClient) (*authtypes.AuthClient, error) {
	_, err := module.licensing.GetActive(ctx, orgID)
	if err != nil {
		return nil, errors.New(errors.TypeLicenseUnavailable, errors.CodeLicenseUnavailable, "a valid license is not available").WithAdditional("this feature requires a valid license").WithAdditional(err.Error())
	}

	client, err := authtypes.NewCustomAuthClient(orgID, postable, module.config.Domain)
	if err != nil {
		return nil, err
	}

	storable, err := authtypes.NewStorableAuthClient(client)
	if err != nil {
		return nil, err
	}

	if err := module.store.Create(ctx, storable); err != nil {
		return nil, err
	}

	return client, nil
}

func (module *module) Update(ctx context.Context, orgID valuer.UUID, id valuer.UUID, updatable *authtypes.UpdatableAuthClient) error {
	if _, err := module.licensing.GetActive(ctx, orgID); err != nil {
		return errors.New(errors.TypeLicenseUnavailable, errors.CodeLicenseUnavailable, "a valid license is not available").WithAdditional("this feature requires a valid license").WithAdditional(err.Error())
	}

	client, err := module.pkgAuthClient.Get(ctx, orgID, id)
	if err != nil {
		return err
	}

	if err := client.Update(updatable); err != nil {
		return err
	}

	storable, err := authtypes.NewStorableAuthClient(client)
	if err != nil {
		return err
	}

	return module.store.Update(ctx, storable)
}

func (module *module) Delete(ctx context.Context, orgID valuer.UUID, id valuer.UUID) error {
	if _, err := module.licensing.GetActive(ctx, orgID); err != nil {
		return errors.New(errors.TypeLicenseUnavailable, errors.CodeLicenseUnavailable, "a valid license is not available").WithAdditional("this feature requires a valid license").WithAdditional(err.Error())
	}

	client, err := module.pkgAuthClient.Get(ctx, orgID, id)
	if err != nil {
		return err
	}

	if err := client.ErrIfManaged(); err != nil {
		return err
	}

	if err := module.tokenizer.DeleteTokensByAuthClientID(ctx, id); err != nil {
		return err
	}

	return module.store.Delete(ctx, orgID, id)
}

func (module *module) Collect(ctx context.Context, orgID valuer.UUID) (map[string]any, error) {
	return module.pkgAuthClient.Collect(ctx, orgID)
}
