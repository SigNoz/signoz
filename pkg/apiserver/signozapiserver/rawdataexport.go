package signozapiserver

import (
	"net/http"

	"github.com/SigNoz/signoz/pkg/http/handler"
	"github.com/SigNoz/signoz/pkg/querybuilder"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/coretypes"
	"github.com/SigNoz/signoz/pkg/types/exporttypes"
	v5 "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/gorilla/mux"
)

func (provider *provider) addRawDataExportRoutes(router *mux.Router) error {

	if err := router.Handle("/api/v1/export_raw_data", handler.New(provider.authzMiddleware.CheckResources(provider.rawDataExportHandler.ExportRawData, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName), handler.OpenAPIDef{
		ID:                  "HandleExportRawDataPOST",
		Tags:                []string{"logs", "traces"},
		Summary:             "Export raw data",
		Description:         "This endpoint allows exporting raw data for traces, logs, and audit logs (signal: logs, source: audit)",
		Request:             new(v5.QueryRangeRequest),
		RequestQuery:        new(exporttypes.ExportRawDataFormatQueryParam),
		RequestContentType:  "application/json",
		Response:            nil,
		ResponseContentType: "application/json",
		SuccessStatusCode:   http.StatusOK,
		ErrorStatusCodes:    []int{http.StatusBadRequest},
		SecuritySchemes: newScopedSecuritySchemes([]string{
			coretypes.ResourceTelemetryResourceLogs.Scope(coretypes.VerbRead),
			coretypes.ResourceTelemetryResourceTraces.Scope(coretypes.VerbRead),
			coretypes.ResourceTelemetryResourceAuditLogs.Scope(coretypes.VerbRead),
		}),
	}, handler.WithResourceDefs(handler.TelemetryResourceDef{
		Verb:      coretypes.VerbRead,
		Category:  coretypes.ActionCategoryDataAccess,
		Selector:  querybuilder.TelemetrySelector,
		Resources: querybuilder.QueryRangeResources,
	}))).Methods(http.MethodPost).GetError(); err != nil {
		return err
	}

	return nil
}
