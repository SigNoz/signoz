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

func (provider *provider) addChangesRoutes(router *mux.Router) error {
	if err := router.Handle("/api/v1/changes", handler.New(
		provider.authzMiddleware.CheckResources(provider.changesHandler.ListChanges, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "ListChanges",
			Tags:                []string{"changes"},
			Summary:             "List changes",
			Description:         "Returns deployment markers detected at read time from the telemetry in the requested time range. A deployment is the first time a (service, environment, version) tuple was seen in traces, logs, or both when signals is omitted. Name and version come from one attribute family (service.version, aws.ecs.task.revision, or faas.version); the environment is the first non-empty of deployment.environment.name and deployment.environment. Records from both signals merge by tuple, with the earliest first seen winning. Supports an optional resource-attribute filter expression, ordering by time, and offset/limit paging. total counts every match before paging. historyAvailableFrom is the earliest time the result can be trusted across the requested signals. When a filter key has no resource attribute in a signal, that signal contributes no records and a warning names the key and the signal.",
			Request:             new(changestypes.PostableChanges),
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
