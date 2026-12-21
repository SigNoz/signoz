package derivedmetric

import (
	"context"

	"github.com/SigNoz/signoz/pkg/types/derivedmetrictypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type Module interface {
	Create(ctx context.Context, orgID valuer.UUID, createdBy string, postable *derivedmetrictypes.PostableDefinition) (*derivedmetrictypes.Definition, error)
	Get(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*derivedmetrictypes.Definition, error)
	List(ctx context.Context, orgID valuer.UUID, params *derivedmetrictypes.ListDefinitionsParams) (*derivedmetrictypes.ListableDefinitions, error)
	Delete(ctx context.Context, orgID valuer.UUID, id valuer.UUID, deletedBy string) error
}
