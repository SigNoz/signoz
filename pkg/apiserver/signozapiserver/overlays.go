package signozapiserver

import (
	"net/http"

	"github.com/SigNoz/signoz/pkg/http/handler"
	"github.com/SigNoz/signoz/pkg/querybuilder"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/changestypes"
	"github.com/SigNoz/signoz/pkg/types/coretypes"
	"github.com/gorilla/mux"
)

func (provider *provider) addOverlaysRoutes(router *mux.Router) error {
	if err := router.Handle("/api/v1/overlays", handler.New(
		provider.authzMiddleware.CheckResources(provider.overlaysHandler.ListOverlays, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "ListOverlays",
			Tags:                []string{"overlays"},
			Summary:             "List change overlays",
			Description:         "Returns the same deployment markers as /api/v1/changes, for drawing chart overlays. It accepts the same kind, time range, signals and resource-attribute filter, but rejects orderBy and offset; the required limit still bounds the returned records. Records merge by (service, environment, version) across signals with the earliest first seen winning; total counts every match before the limit, and historyAvailableFrom is the earliest time the result can be trusted across the requested signals.",
			Request:             new(changestypes.PostableOverlays),
			RequestContentType:  "application/json",
			Response:            new(changestypes.Changes),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusUnauthorized},
			Deprecated:          false,
			SecuritySchemes: newScopedSecuritySchemes([]string{
				coretypes.ResourceTelemetryResourceTraces.Scope(coretypes.VerbRead),
				coretypes.ResourceTelemetryResourceLogs.Scope(coretypes.VerbRead),
			}),
		}, handler.WithResourceDefs(
			handler.TelemetryResourceDef{
				Verb:      coretypes.VerbRead,
				Category:  coretypes.ActionCategoryDataAccess,
				Selector:  querybuilder.TelemetrySelector,
				Resources: querybuilder.BuilderQueryWithFilterExpressionResources(coretypes.ResourceTelemetryResourceTraces, "filter.expression"),
			},
			handler.TelemetryResourceDef{
				Verb:      coretypes.VerbRead,
				Category:  coretypes.ActionCategoryDataAccess,
				Selector:  querybuilder.TelemetrySelector,
				Resources: querybuilder.BuilderQueryWithFilterExpressionResources(coretypes.ResourceTelemetryResourceLogs, "filter.expression"),
			},
		))).Methods(http.MethodPost).GetError(); err != nil {
		return err
	}

	return nil
}
