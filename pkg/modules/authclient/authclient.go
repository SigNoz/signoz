package authclient

import (
	"context"

	"github.com/SigNoz/signoz/pkg/statsreporter"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type Module interface {
	ListByOrgID(context.Context, valuer.UUID) ([]*authtypes.AuthClient, error)
	Get(context.Context, valuer.UUID, valuer.UUID) (*authtypes.AuthClient, error)
	GetByOrgIDAndClientID(context.Context, valuer.UUID, string) (*authtypes.AuthClient, error)
	Create(context.Context, valuer.UUID, *authtypes.PostableAuthClient) (*authtypes.AuthClient, error)
	Update(context.Context, valuer.UUID, valuer.UUID, *authtypes.UpdatableAuthClient) error
	Delete(context.Context, valuer.UUID, valuer.UUID) error

	statsreporter.StatsCollector
}
