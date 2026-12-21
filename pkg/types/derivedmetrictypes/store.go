package derivedmetrictypes

import (
	"context"

	"github.com/SigNoz/signoz/pkg/valuer"
)

type Store interface {
	Create(ctx context.Context, definition *Definition) error
	Get(ctx context.Context, orgID valuer.UUID, name string) (*Definition, error)
	ListActive(ctx context.Context, orgID valuer.UUID) ([]*Definition, error)
	Update(ctx context.Context, definition *Definition) error
}
