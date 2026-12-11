package changes

import (
	"context"
	"net/http"

	"github.com/SigNoz/signoz/pkg/types/changestypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type Handler interface {
	ListChanges(http.ResponseWriter, *http.Request)
	ListOverlays(http.ResponseWriter, *http.Request)
}

type Module interface {
	ListChanges(ctx context.Context, orgID valuer.UUID, req *changestypes.PostableChanges) (*changestypes.Changes, error)
	ListOverlays(ctx context.Context, orgID valuer.UUID, req *changestypes.PostableOverlays) (*changestypes.Changes, error)
}
