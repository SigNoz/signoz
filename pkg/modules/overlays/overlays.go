package overlays

import (
	"context"
	"net/http"

	"github.com/SigNoz/signoz/pkg/types/changestypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type Handler interface {
	ListOverlays(http.ResponseWriter, *http.Request)
}

type Module interface {
	ListOverlays(ctx context.Context, orgID valuer.UUID, req *changestypes.PostableOverlays) (*changestypes.Changes, error)
}
