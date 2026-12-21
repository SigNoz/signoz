package implnotificationtemplate

import (
	"context"
	"net/http"
	"time"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/http/binding"
	"github.com/SigNoz/signoz/pkg/http/render"
	"github.com/SigNoz/signoz/pkg/modules/notificationtemplate"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/notificationtemplatetypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/gorilla/mux"
)

type handler struct {
	module notificationtemplate.Module
}

func NewHandler(module notificationtemplate.Module) notificationtemplate.Handler {
	return &handler{module: module}
}

func (handler *handler) List(rw http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
	defer cancel()

	claims, err := authtypes.ClaimsFromContext(ctx)
	if err != nil {
		render.Error(rw, err)
		return
	}

	var query notificationtemplatetypes.ListNotificationTemplatesQuery
	if err := binding.Query.BindQuery(r.URL.Query(), &query); err != nil {
		render.Error(rw, err)
		return
	}

	templates, err := handler.module.List(ctx, valuer.MustNewUUID(claims.OrgID), query.AlertType)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusOK, templates)
}

func (handler *handler) Get(rw http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
	defer cancel()

	claims, err := authtypes.ClaimsFromContext(ctx)
	if err != nil {
		render.Error(rw, err)
		return
	}

	id, err := templateIDFromPath(r)
	if err != nil {
		render.Error(rw, err)
		return
	}

	template, err := handler.module.Get(ctx, valuer.MustNewUUID(claims.OrgID), id)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusOK, template)
}

func (handler *handler) Create(rw http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
	defer cancel()

	claims, err := authtypes.ClaimsFromContext(ctx)
	if err != nil {
		render.Error(rw, err)
		return
	}

	postable := new(notificationtemplatetypes.PostableNotificationTemplate)
	if err := binding.JSON.BindBody(r.Body, postable); err != nil {
		render.Error(rw, err)
		return
	}

	template, err := handler.module.Create(ctx, valuer.MustNewUUID(claims.OrgID), claims.Email, postable)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusCreated, template)
}

func (handler *handler) Update(rw http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
	defer cancel()

	claims, err := authtypes.ClaimsFromContext(ctx)
	if err != nil {
		render.Error(rw, err)
		return
	}

	id, err := templateIDFromPath(r)
	if err != nil {
		render.Error(rw, err)
		return
	}

	updatable := new(notificationtemplatetypes.UpdatableNotificationTemplate)
	if err := binding.JSON.BindBody(r.Body, updatable); err != nil {
		render.Error(rw, err)
		return
	}

	template, err := handler.module.Update(ctx, valuer.MustNewUUID(claims.OrgID), id, claims.Email, updatable)
	if err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusOK, template)
}

func (handler *handler) Delete(rw http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
	defer cancel()

	claims, err := authtypes.ClaimsFromContext(ctx)
	if err != nil {
		render.Error(rw, err)
		return
	}

	id, err := templateIDFromPath(r)
	if err != nil {
		render.Error(rw, err)
		return
	}

	if err := handler.module.Delete(ctx, valuer.MustNewUUID(claims.OrgID), id); err != nil {
		render.Error(rw, err)
		return
	}

	render.Success(rw, http.StatusNoContent, nil)
}

func templateIDFromPath(r *http.Request) (valuer.UUID, error) {
	id, err := valuer.NewUUID(mux.Vars(r)["id"])
	if err != nil {
		return valuer.UUID{}, errors.Wrapf(err, errors.TypeInvalidInput, notificationtemplatetypes.ErrCodeNotificationTemplateInvalidInput, "id is not a valid uuid")
	}

	return id, nil
}
