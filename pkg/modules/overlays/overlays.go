package overlays

import (
	"context"
	"net/http"

	"github.com/SigNoz/signoz/pkg/types/overlaytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type Module interface {
	ListOverlays(context.Context, valuer.UUID, *overlaytypes.PostableOverlays) (*overlaytypes.Overlays, error)
}

type Handler interface {
	ListOverlays(http.ResponseWriter, *http.Request)
}
