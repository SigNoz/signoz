package imploverlays

import (
	"net/http"

	"github.com/SigNoz/signoz/pkg/http/binding"
	"github.com/SigNoz/signoz/pkg/http/render"
	"github.com/SigNoz/signoz/pkg/modules/overlays"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/overlaytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type handler struct {
	module overlays.Module
}

func NewHandler(module overlays.Module) overlays.Handler {
	return &handler{module: module}
}

func (handler *handler) ListOverlays(rw http.ResponseWriter, req *http.Request) {
	claims, err := authtypes.ClaimsFromContext(req.Context())
	if err != nil {
		render.Error(rw, err)
		return
	}

	var postable overlaytypes.PostableOverlays
	if err := binding.JSON.BindBody(req.Body, &postable); err != nil {
		render.Error(rw, err)
		return
	}

	overlays, err := handler.module.ListOverlays(req.Context(), valuer.MustNewUUID(claims.OrgID), &postable)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusOK, overlays)
}
