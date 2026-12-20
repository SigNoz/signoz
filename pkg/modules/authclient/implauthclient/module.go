package implauthclient

import (
	"context"

	"github.com/SigNoz/signoz/pkg/modules/authclient"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type module struct {
	store authclient.Store
}

func NewModule(store authclient.Store) authclient.Module {
	return &module{store: store}
}

func (module *module) Get(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*authtypes.AuthClient, error) {
	return module.store.Get(ctx, orgID, id)
}

func (module *module) ListByClientID(ctx context.Context, clientID string) ([]*authtypes.AuthClient, error) {
	return module.store.ListByClientID(ctx, clientID)
}
