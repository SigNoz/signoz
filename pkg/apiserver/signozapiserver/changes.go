package signozapiserver

import (
	"net/http"

	"github.com/SigNoz/signoz/pkg/http/handler"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/changetypes"
	"github.com/SigNoz/signoz/pkg/types/coretypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/gorilla/mux"
)

func (provider *provider) addChangesRoutes(router *mux.Router) error {
	if err := router.Handle("/api/v1/changes", handler.New(
		provider.authzMiddleware.CheckResources(provider.changesHandler.ListChanges, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "ListChanges",
			Tags:                []string{"changes"},
			Summary:             "List changes",
			Description:         "Returns one page of changes of a kind in a time range, newest first by default. A deployment is one record per service, environment and version, placed at the first time the version was seen.",
			Request:             new(changetypes.PostableChanges),
			RequestContentType:  "application/json",
			Response:            new(changetypes.Changes),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusUnauthorized},
			Deprecated:          false,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceChange.Scope(coretypes.VerbList)}),
		}, handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceChange,
			Verb:     coretypes.VerbList,
			Category: coretypes.ActionCategoryDataAccess,
			Selector: coretypes.WildcardSelector,
		}))).Methods(http.MethodPost).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v1/changes/fields/keys", handler.New(
		provider.authzMiddleware.CheckResources(provider.changesHandler.ListFieldKeys, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "ListChangesFieldKeys",
			Tags:                []string{"changes"},
			Summary:             "List change field keys",
			Description:         "Returns the keys a changes or overlays filter can use: the columns, and every label and metadata key seen in the time range.",
			Request:             nil,
			RequestQuery:        new(changetypes.PostableFieldKeysParams),
			RequestContentType:  "",
			Response:            new(telemetrytypes.GettableFieldKeys),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusUnauthorized},
			Deprecated:          false,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceChange.Scope(coretypes.VerbList)}),
		}, handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceChange,
			Verb:     coretypes.VerbList,
			Category: coretypes.ActionCategoryDataAccess,
			Selector: coretypes.WildcardSelector,
		}))).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v1/changes/fields/values", handler.New(
		provider.authzMiddleware.CheckResources(provider.changesHandler.ListFieldValues, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "ListChangesFieldValues",
			Tags:                []string{"changes"},
			Summary:             "List change field values",
			Description:         "Returns the distinct values of one filter key seen in the time range.",
			Request:             nil,
			RequestQuery:        new(changetypes.PostableFieldValuesParams),
			RequestContentType:  "",
			Response:            new(telemetrytypes.GettableFieldValues),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusUnauthorized},
			Deprecated:          false,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceChange.Scope(coretypes.VerbList)}),
		}, handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceChange,
			Verb:     coretypes.VerbList,
			Category: coretypes.ActionCategoryDataAccess,
			Selector: coretypes.WildcardSelector,
		}))).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	return nil
}
