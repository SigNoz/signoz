package signozapiserver

import (
	"net/http"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/factory"
	pkghandler "github.com/SigNoz/signoz/pkg/http/handler"
	"github.com/SigNoz/signoz/pkg/http/render"
	"github.com/gorilla/mux"
	openapi "github.com/swaggest/openapi-go"
)

type healthOpenAPIHandler struct {
	handlerFunc http.HandlerFunc
	id          string
	summary     string
}

func newHealthOpenAPIHandler(handlerFunc http.HandlerFunc, id, summary string) pkghandler.Handler {
	return &healthOpenAPIHandler{
		handlerFunc: handlerFunc,
		id:          id,
		summary:     summary,
	}
}

func (handler *healthOpenAPIHandler) ServeHTTP(rw http.ResponseWriter, req *http.Request) {
	handler.handlerFunc.ServeHTTP(rw, req)
}

func (handler *healthOpenAPIHandler) ServeOpenAPI(opCtx openapi.OperationContext) {
	opCtx.SetID(handler.id)
	opCtx.SetTags("health")
	opCtx.SetSummary(handler.summary)

	response := render.SuccessResponse{
		Status: render.StatusSuccess.String(),
		Data:   new(factory.Response),
	}

	opCtx.AddRespStructure(
		response,
		openapi.WithContentType("application/json"),
		openapi.WithHTTPStatus(http.StatusOK),
	)
	opCtx.AddRespStructure(
		response,
		openapi.WithContentType("application/json"),
		openapi.WithHTTPStatus(http.StatusServiceUnavailable),
	)
}

func (handler *healthOpenAPIHandler) ResourceDefs() []pkghandler.ResourceDef {
	// Health endpoints don't act on resources.
	return nil
}

type livezOpenAPIHandler struct {
	handlerFunc http.HandlerFunc
}

func newLivezOpenAPIHandler(handlerFunc http.HandlerFunc) pkghandler.Handler {
	return &livezOpenAPIHandler{handlerFunc: handlerFunc}
}

func (handler *livezOpenAPIHandler) ServeHTTP(rw http.ResponseWriter, req *http.Request) {
	handler.handlerFunc.ServeHTTP(rw, req)
}

func (handler *livezOpenAPIHandler) ServeOpenAPI(opCtx openapi.OperationContext) {
	opCtx.SetID("Livez")
	opCtx.SetTags("health")
	opCtx.SetSummary("Liveness check")
	opCtx.SetDescription("")
	opCtx.SetIsDeprecated(false)

	response := struct {
		Status string `json:"status" required:"true"`
	}{
		Status: render.StatusSuccess.String(),
	}

	opCtx.AddRespStructure(
		response,
		openapi.WithContentType("application/json"),
		openapi.WithHTTPStatus(http.StatusOK),
	)
	opCtx.AddRespStructure(
		render.ErrorResponse{Status: render.StatusError.String(), Error: &errors.JSON{}},
		openapi.WithContentType("application/json"),
		openapi.WithHTTPStatus(http.StatusInternalServerError),
	)
}

func (handler *livezOpenAPIHandler) ResourceDefs() []pkghandler.ResourceDef {
	return nil
}

func (provider *provider) addRegistryRoutes(router *mux.Router) error {
	if err := router.Handle("/api/v2/healthz", newHealthOpenAPIHandler(
		provider.authzMiddleware.OpenAccess(provider.factoryHandler.Healthz),
		"Healthz",
		"Health check",
	)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/readyz", newHealthOpenAPIHandler(
		provider.authzMiddleware.OpenAccess(provider.factoryHandler.Readyz),
		"Readyz",
		"Readiness check",
	)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/livez", newLivezOpenAPIHandler(
		provider.authzMiddleware.OpenAccess(provider.factoryHandler.Livez),
	)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	return nil
}
