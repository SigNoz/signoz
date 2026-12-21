package derivedmetrictypes

import (
	"context"

	"github.com/SigNoz/signoz/pkg/valuer"
)

type Store interface {
	Create(ctx context.Context, definition *Definition) error
	Get(ctx context.Context, orgID valuer.UUID, name string) (*Definition, error)
	// List returns one page of the active definitions and how many there are
	// across all pages.
	List(ctx context.Context, orgID valuer.UUID, params *ListDefinitionsParams) ([]*Definition, int64, error)
	// ListActive returns every active definition, unpaged.
	ListActive(ctx context.Context, orgID valuer.UUID) ([]*Definition, error)
	Update(ctx context.Context, definition *Definition) error
}
