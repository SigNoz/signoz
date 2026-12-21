package derivedmetric

import (
	"context"
	"net/http"

	"github.com/SigNoz/signoz/pkg/types/derivedmetrictypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type Module interface {
	Create(ctx context.Context, orgID valuer.UUID, createdBy string, creator valuer.UUID, postable *derivedmetrictypes.PostableDefinition) (*derivedmetrictypes.Definition, error)
	Preview(ctx context.Context, orgID valuer.UUID, preview *derivedmetrictypes.PostablePreview) (*derivedmetrictypes.GettablePreview, error)
	Get(ctx context.Context, orgID valuer.UUID, id valuer.UUID) (*derivedmetrictypes.Definition, error)
	List(ctx context.Context, orgID valuer.UUID, params *derivedmetrictypes.ListDefinitionsParams) (*derivedmetrictypes.ListableDefinitions, error)
	Delete(ctx context.Context, orgID valuer.UUID, id valuer.UUID, deletedBy string) error
}

type Handler interface {
	Create(http.ResponseWriter, *http.Request)
	Preview(http.ResponseWriter, *http.Request)
	List(http.ResponseWriter, *http.Request)
	Get(http.ResponseWriter, *http.Request)
	Delete(http.ResponseWriter, *http.Request)
}
