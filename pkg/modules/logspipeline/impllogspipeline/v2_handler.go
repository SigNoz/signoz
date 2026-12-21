package impllogspipeline

import (
	"net/http"

	"github.com/SigNoz/signoz/pkg/http/binding"
	"github.com/SigNoz/signoz/pkg/http/render"
	"github.com/SigNoz/signoz/pkg/modules/logspipeline"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/logpipelinetypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/gorilla/mux"
)

type handler struct {
	module logspipeline.Module
}

func NewHandler(module logspipeline.Module) logspipeline.Handler {
	return &handler{module: module}
}

func (handler *handler) ListV2(rw http.ResponseWriter, req *http.Request) {
	ctx := req.Context()

	claims, err := authtypes.ClaimsFromContext(ctx)
	if err != nil {
		render.Error(rw, err)
		return
	}

	in := new(logpipelinetypes.ListLogPipelinesParams)
	if err := binding.Query.BindQuery(req.URL.Query(), in); err != nil {
		render.Error(rw, err)
		return
	}
	if err := in.Validate(); err != nil {
		render.Error(rw, err)
		return
	}

	out, err := handler.module.ListV2(ctx, valuer.MustNewUUID(claims.OrgID), in)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusOK, out)
}

func (handler *handler) GetV2(rw http.ResponseWriter, req *http.Request) {
	ctx := req.Context()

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

	out, err := handler.module.GetV2(ctx, valuer.MustNewUUID(claims.OrgID), id)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusOK, out)
}

func (handler *handler) CreateV2(rw http.ResponseWriter, req *http.Request) {
	ctx := req.Context()

	claims, err := authtypes.ClaimsFromContext(ctx)
	if err != nil {
		render.Error(rw, err)
		return
	}

	in := new(logpipelinetypes.PostableLogPipeline)
	if err := binding.JSON.BindBody(req.Body, in, binding.WithDisallowUnknownFields(true)); err != nil {
		render.Error(rw, err)
		return
	}
	if err := in.Validate(); err != nil {
		render.Error(rw, err)
		return
	}

	out, err := handler.module.CreateV2(ctx, valuer.MustNewUUID(claims.OrgID), claims.Email, in)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusCreated, out)
}

func (handler *handler) UpdateV2(rw http.ResponseWriter, req *http.Request) {
	ctx := req.Context()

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

	in := new(logpipelinetypes.UpdatableLogPipeline)
	if err := binding.JSON.BindBody(req.Body, in, binding.WithDisallowUnknownFields(true)); err != nil {
		render.Error(rw, err)
		return
	}
	if err := in.Validate(); err != nil {
		render.Error(rw, err)
		return
	}

	out, err := handler.module.UpdateV2(ctx, valuer.MustNewUUID(claims.OrgID), id, claims.Email, in)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusOK, out)
}

func (handler *handler) PatchV2(rw http.ResponseWriter, req *http.Request) {
	ctx := req.Context()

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

	in := new(logpipelinetypes.PatchableLogPipeline)
	if err := binding.JSON.BindBody(req.Body, in, binding.WithDisallowUnknownFields(true)); err != nil {
		render.Error(rw, err)
		return
	}
	if err := in.Validate(); err != nil {
		render.Error(rw, err)
		return
	}

	out, err := handler.module.PatchV2(ctx, valuer.MustNewUUID(claims.OrgID), id, claims.Email, in)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusOK, out)
}

func (handler *handler) DeleteV2(rw http.ResponseWriter, req *http.Request) {
	ctx := req.Context()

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

	if err := handler.module.DeleteV2(ctx, valuer.MustNewUUID(claims.OrgID), id); err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusNoContent, nil)
}

func (handler *handler) UpdateOrderV2(rw http.ResponseWriter, req *http.Request) {
	ctx := req.Context()

	claims, err := authtypes.ClaimsFromContext(ctx)
	if err != nil {
		render.Error(rw, err)
		return
	}

	in := new(logpipelinetypes.UpdatableLogPipelineOrder)
	if err := binding.JSON.BindBody(req.Body, in, binding.WithDisallowUnknownFields(true)); err != nil {
		render.Error(rw, err)
		return
	}
	if err := in.Validate(); err != nil {
		render.Error(rw, err)
		return
	}

	if err := handler.module.UpdateOrderV2(ctx, valuer.MustNewUUID(claims.OrgID), claims.Email, in); err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusNoContent, nil)
}
