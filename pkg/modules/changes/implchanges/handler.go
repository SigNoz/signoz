package implchanges

import (
	"net/http"

	"github.com/SigNoz/signoz/pkg/http/binding"
	"github.com/SigNoz/signoz/pkg/http/render"
	"github.com/SigNoz/signoz/pkg/modules/changes"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/changetypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type handler struct {
	module changes.Module
}

func NewHandler(module changes.Module) changes.Handler {
	return &handler{module: module}
}

func (handler *handler) ListChanges(rw http.ResponseWriter, req *http.Request) {
	claims, err := authtypes.ClaimsFromContext(req.Context())
	if err != nil {
		render.Error(rw, err)
		return
	}

	var postable changetypes.PostableChanges
	if err := binding.JSON.BindBody(req.Body, &postable); err != nil {
		render.Error(rw, err)
		return
	}

	changes, err := handler.module.ListChanges(req.Context(), valuer.MustNewUUID(claims.OrgID), &postable)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusOK, changes)
}

func (handler *handler) ListFieldKeys(rw http.ResponseWriter, req *http.Request) {
	claims, err := authtypes.ClaimsFromContext(req.Context())
	if err != nil {
		render.Error(rw, err)
		return
	}

	var params changetypes.PostableFieldKeysParams
	if err := binding.Query.BindQuery(req.URL.Query(), &params); err != nil {
		render.Error(rw, err)
		return
	}

	if err := params.Validate(); err != nil {
		render.Error(rw, err)
		return
	}

	fieldKeys, err := handler.module.ListFieldKeys(req.Context(), valuer.MustNewUUID(claims.OrgID), &params)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusOK, fieldKeys)
}

func (handler *handler) ListFieldValues(rw http.ResponseWriter, req *http.Request) {
	claims, err := authtypes.ClaimsFromContext(req.Context())
	if err != nil {
		render.Error(rw, err)
		return
	}

	var params changetypes.PostableFieldValuesParams
	if err := binding.Query.BindQuery(req.URL.Query(), &params); err != nil {
		render.Error(rw, err)
		return
	}

	if err := params.Validate(); err != nil {
		render.Error(rw, err)
		return
	}

	fieldValues, err := handler.module.ListFieldValues(req.Context(), valuer.MustNewUUID(claims.OrgID), &params)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusOK, fieldValues)
}
