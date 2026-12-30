package implderivedmetric

import (
	"context"
	"net/http"
	"time"

	"github.com/gorilla/mux"

	"github.com/SigNoz/signoz/pkg/http/binding"
	"github.com/SigNoz/signoz/pkg/http/render"
	"github.com/SigNoz/signoz/pkg/modules/derivedmetric"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/derivedmetrictypes"
	"github.com/SigNoz/signoz/pkg/valuer"
)

type handler struct {
	module derivedmetric.Module
}

func NewHandler(module derivedmetric.Module) derivedmetric.Handler {
	return &handler{module: module}
}

func (handler *handler) Create(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 10*time.Second)
	defer cancel()

	claims, err := authtypes.ClaimsFromContext(ctx)
	if err != nil {
		render.Error(rw, err)
		return
	}

	postable := new(derivedmetrictypes.PostableDefinition)
	if err := binding.JSON.BindBody(req.Body, postable); err != nil {
		render.Error(rw, err)
		return
	}

	definition, err := handler.module.Create(ctx, valuer.MustNewUUID(claims.OrgID), claims.Email, valuer.MustNewUUID(claims.IdentityID()), postable)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusCreated, definition)
}

func (handler *handler) List(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 10*time.Second)
	defer cancel()

	claims, err := authtypes.ClaimsFromContext(ctx)
	if err != nil {
		render.Error(rw, err)
		return
	}

	params := new(derivedmetrictypes.ListDefinitionsParams)
	if err := binding.Query.BindQuery(req.URL.Query(), params); err != nil {
		render.Error(rw, err)
		return
	}
	if err := params.Validate(); err != nil {
		render.Error(rw, err)
		return
	}

	definitions, err := handler.module.List(ctx, valuer.MustNewUUID(claims.OrgID), params)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusOK, definitions)
}

func (handler *handler) Get(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 10*time.Second)
	defer cancel()

	claims, err := authtypes.ClaimsFromContext(ctx)
	if err != nil {
		render.Error(rw, err)
		return
	}

	id, err := valuer.NewUUID(mux.Vars(req)["id"])
	if err != nil {
		render.Error(rw, err)
		return
	}

	definition, err := handler.module.Get(ctx, valuer.MustNewUUID(claims.OrgID), id)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusOK, definition)
}

func (handler *handler) Delete(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), 10*time.Second)
	defer cancel()

	claims, err := authtypes.ClaimsFromContext(ctx)
	if err != nil {
		render.Error(rw, err)
		return
	}

	id, err := valuer.NewUUID(mux.Vars(req)["id"])
	if err != nil {
		render.Error(rw, err)
		return
	}

	if err := handler.module.Delete(ctx, valuer.MustNewUUID(claims.OrgID), id, claims.Email, valuer.MustNewUUID(claims.IdentityID())); err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusNoContent, nil)
}
