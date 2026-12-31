package derivedmetrictypes

import (
	"context"

	"github.com/SigNoz/signoz/pkg/valuer"
)

type Store interface {
	Create(ctx context.Context, definition *Definition) error
	Get(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*Definition, error)
	// List returns one page of the active definitions and how many there are
	// across all pages.
	List(ctx context.Context, orgID valuer.UUID, params *ListDefinitionsParams) ([]*Definition, int64, error)
	// ListActive returns every active definition, oldest first.
	ListActive(ctx context.Context, orgID valuer.UUID) ([]*Definition, error)
	// ListByNames returns the definitions of the given metric names, deleted
	// ones included.
	ListByNames(ctx context.Context, orgID valuer.UUID, names []string) ([]*Definition, error)
	Update(ctx context.Context, definition *Definition) error
}
