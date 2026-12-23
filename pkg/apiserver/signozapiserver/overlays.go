package signozapiserver

import (
	"net/http"

	"github.com/SigNoz/signoz/pkg/http/handler"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/coretypes"
	"github.com/SigNoz/signoz/pkg/types/overlaytypes"
	"github.com/gorilla/mux"
)

func (provider *provider) addOverlaysRoutes(router *mux.Router) error {
	if err := router.Handle("/api/v1/overlays", handler.New(
		provider.authzMiddleware.CheckResources(provider.overlaysHandler.ListOverlays, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "ListOverlays",
			Tags:                []string{"overlays"},
			Summary:             "List overlays",
			Description:         "Returns the changes of a kind in a time range, to draw on a chart. It takes the same filter as the changes list and has no paging.",
			Request:             new(overlaytypes.PostableOverlays),
			RequestContentType:  "application/json",
			Response:            new(overlaytypes.Overlays),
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

	return nil
}
