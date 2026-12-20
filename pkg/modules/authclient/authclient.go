package authclient

import (
	"context"

	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type Module interface {
	Get(context.Context, valuer.UUID, valuer.UUID) (*authtypes.AuthClient, error)
	ListByClientID(context.Context, string) ([]*authtypes.AuthClient, error)
}

type Store interface {
	Get(context.Context, valuer.UUID, valuer.UUID) (*authtypes.AuthClient, error)
	ListByClientID(context.Context, string) ([]*authtypes.AuthClient, error)
}
