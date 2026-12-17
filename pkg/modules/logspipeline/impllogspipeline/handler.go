package impllogspipeline

import (
	"context"
	"net/http"
	"time"

	"github.com/SigNoz/signoz/pkg/http/binding"
	"github.com/SigNoz/signoz/pkg/http/render"
	"github.com/SigNoz/signoz/pkg/modules/logspipeline"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/logspipelinetypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/gorilla/mux"
)

const requestTimeout = 10 * time.Second

type handler struct {
	module logspipeline.Module
}

func NewHandler(module logspipeline.Module) logspipeline.Handler {
	return &handler{module: module}
}

func (handler *handler) List(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), requestTimeout)
	defer cancel()

	claims, err := authtypes.ClaimsFromContext(ctx)
	if err != nil {
		render.Error(rw, err)
		return
	}

	in := new(logspipelinetypes.ListPipelinesParams)
	if err := binding.Query.BindQuery(req.URL.Query(), in); err != nil {
		render.Error(rw, err)
		return
	}
	if err := in.Validate(); err != nil {
		render.Error(rw, err)
		return
	}

	out, err := handler.module.List(ctx, valuer.MustNewUUID(claims.OrgID), in)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusOK, out)
}

func (handler *handler) Get(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), requestTimeout)
	defer cancel()

	claims, err := authtypes.ClaimsFromContext(ctx)
	if err != nil {
		render.Error(rw, err)
		return
	}

	out, err := handler.module.Get(ctx, valuer.MustNewUUID(claims.OrgID), mux.Vars(req)["name"])
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusOK, out)
}

func (handler *handler) Create(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), requestTimeout)
	defer cancel()

	claims, err := authtypes.ClaimsFromContext(ctx)
	if err != nil {
		render.Error(rw, err)
		return
	}

	in := new(logspipelinetypes.PostablePipeline)
	if err := binding.JSON.BindBody(req.Body, in, binding.WithDisallowUnknownFields(true)); err != nil {
		render.Error(rw, err)
		return
	}
	if err := in.Validate(); err != nil {
		render.Error(rw, err)
		return
	}

	out, err := handler.module.Create(ctx, valuer.MustNewUUID(claims.OrgID), claims.Email, in)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusCreated, out)
}

func (handler *handler) Update(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), requestTimeout)
	defer cancel()

	claims, err := authtypes.ClaimsFromContext(ctx)
	if err != nil {
		render.Error(rw, err)
		return
	}

	in := new(logspipelinetypes.UpdatablePipeline)
	if err := binding.JSON.BindBody(req.Body, in, binding.WithDisallowUnknownFields(true)); err != nil {
		render.Error(rw, err)
		return
	}
	if err := in.Validate(); err != nil {
		render.Error(rw, err)
		return
	}

	out, err := handler.module.Update(ctx, valuer.MustNewUUID(claims.OrgID), mux.Vars(req)["name"], claims.Email, in)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusOK, out)
}

func (handler *handler) UpdateState(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), requestTimeout)
	defer cancel()

	claims, err := authtypes.ClaimsFromContext(ctx)
	if err != nil {
		render.Error(rw, err)
		return
	}

	in := new(logspipelinetypes.UpdatablePipelineState)
	if err := binding.JSON.BindBody(req.Body, in, binding.WithDisallowUnknownFields(true)); err != nil {
		render.Error(rw, err)
		return
	}
	if err := in.Validate(); err != nil {
		render.Error(rw, err)
		return
	}

	out, err := handler.module.UpdateState(ctx, valuer.MustNewUUID(claims.OrgID), mux.Vars(req)["name"], claims.Email, in)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusOK, out)
}

func (handler *handler) Delete(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), requestTimeout)
	defer cancel()

	claims, err := authtypes.ClaimsFromContext(ctx)
	if err != nil {
		render.Error(rw, err)
		return
	}

	in := new(logspipelinetypes.DeletePipelineParams)
	if err := binding.Query.BindQuery(req.URL.Query(), in); err != nil {
		render.Error(rw, err)
		return
	}
	if err := in.Validate(); err != nil {
		render.Error(rw, err)
		return
	}

	if err := handler.module.Delete(ctx, valuer.MustNewUUID(claims.OrgID), mux.Vars(req)["name"], claims.Email, in.UpdatedAt); err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusNoContent, nil)
}

func (handler *handler) UpdateOrder(rw http.ResponseWriter, req *http.Request) {
	ctx, cancel := context.WithTimeout(req.Context(), requestTimeout)
	defer cancel()

	claims, err := authtypes.ClaimsFromContext(ctx)
	if err != nil {
		render.Error(rw, err)
		return
	}

	in := new(logspipelinetypes.UpdatablePipelineOrder)
	if err := binding.JSON.BindBody(req.Body, in, binding.WithDisallowUnknownFields(true)); err != nil {
		render.Error(rw, err)
		return
	}
	if err := in.Validate(); err != nil {
		render.Error(rw, err)
		return
	}

	if err := handler.module.UpdateOrder(ctx, valuer.MustNewUUID(claims.OrgID), claims.Email, in); err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusNoContent, nil)
}
