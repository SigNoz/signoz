package signozsnipper

import (
	"context"
	"log/slog"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/snipper"
	"github.com/SigNoz/signoz/pkg/types/snippertypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type provider struct {
	settings factory.ScopedProviderSettings
	config   snipper.Config
	store    snippertypes.Store
	stopC    chan struct{}
}

func NewFactory(store snippertypes.Store) factory.ProviderFactory[snipper.Snipper, snipper.Config] {
	return factory.NewProviderFactory(factory.MustNewName("signoz"), func(ctx context.Context, providerSettings factory.ProviderSettings, config snipper.Config) (snipper.Snipper, error) {
		return New(ctx, providerSettings, config, store)
	})
}

func New(_ context.Context, providerSettings factory.ProviderSettings, config snipper.Config, store snippertypes.Store) (snipper.Snipper, error) {
	settings := factory.NewScopedProviderSettings(providerSettings, "github.com/SigNoz/signoz/pkg/snipper/signozsnipper")

	return &provider{
		settings: settings,
		config:   config,
		store:    store,
		stopC:    make(chan struct{}),
	}, nil
}

func (provider *provider) Start(_ context.Context) error {
	<-provider.stopC
	return nil
}

func (provider *provider) Stop(_ context.Context) error {
	close(provider.stopC)
	return nil
}

func (provider *provider) Create(ctx context.Context, orgID valuer.UUID, source snippertypes.Source, rawURL string) (*snippertypes.Snip, error) {
	snip, err := snippertypes.NewSnip(orgID, source, rawURL)
	if err != nil {
		return nil, err
	}

	return provider.store.CreateOrGet(ctx, snip)
}

func (provider *provider) GetByID(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*snippertypes.Snip, error) {
	snip, err := provider.store.GetByID(ctx, orgID, id)
	if err != nil {
		return nil, err
	}

	snip.Touch(time.Now())
	if err := provider.store.Update(ctx, orgID, snip); err != nil {
		provider.settings.Logger().WarnContext(
			ctx,
			"failed to update snip last_seen_at",
			errors.Attr(err),
			slog.String("snip_id", id.StringValue()),
			slog.String("org_id", orgID.StringValue()),
		)
	}

	return snip, nil
}
