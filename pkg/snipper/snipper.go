package snipper

import (
	"context"

	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/types/snippertypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type Snipper interface {
	factory.Service
	Create(ctx context.Context, orgID valuer.UUID, source snippertypes.Source, rawURL string) (*snippertypes.Snip, error)
	GetByID(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*snippertypes.Snip, error)
}
