package signozapiserver

import (
	"net/http"

	"github.com/SigNoz/signoz/pkg/flagger"
	"github.com/SigNoz/signoz/pkg/http/handler"
	"github.com/SigNoz/signoz/pkg/types"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/coretypes"
	"github.com/gorilla/mux"
)

func (provider *provider) addAuthClientRoutes(router *mux.Router) error {
	if err := router.Handle("/api/v1/auth_clients", handler.New(
		provider.authzMiddleware.CheckResources(provider.gate.On(flagger.FeatureUseAuthClient, provider.authClientHandler.List), authtypes.SigNozAdminRoleName),
		handler.OpenAPIDef{
			ID:                  "ListAuthClients",
			Tags:                []string{"authclients"},
			Summary:             "List auth clients",
			Description:         "Returns a page of the auth clients for an organisation. `query` is a filter expression over name, display_name, type, enabled, created_at and updated_at, for example `type = 'custom' AND enabled = true`; `sort`/`order` pick the ordering and `limit`/`offset` the page.",
			Request:             nil,
			RequestQuery:        new(authtypes.ListAuthClientsParams),
			RequestContentType:  "",
			Response:            new(authtypes.ListableAuthClients),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotFound},
			Deprecated:          false,
			Stability:           handler.StabilityDevelopment,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceAuthClient.Scope(coretypes.VerbList)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceAuthClient,
			Verb:     coretypes.VerbList,
			Category: coretypes.ActionCategoryAccessControl,
			Selector: coretypes.WildcardSelector,
		}),
	)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v1/auth_clients", handler.New(
		provider.authzMiddleware.CheckResources(provider.gate.On(flagger.FeatureUseAuthClient, provider.authClientHandler.Create), authtypes.SigNozAdminRoleName),
		handler.OpenAPIDef{
			ID:                  "CreateAuthClient",
			Tags:                []string{"authclients"},
			Summary:             "Create auth client",
			Description:         "Creates a custom auth client in the organisation and returns its ID. SigNoz generates the `clientId`. Names must be unique in the organisation, and names starting with `signoz` are reserved for managed auth clients.",
			Request:             new(authtypes.PostableAuthClient),
			RequestContentType:  "application/json",
			RequestExamples:     createAuthClientExamples(),
			Response:            new(types.Identifiable),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusCreated,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotFound, http.StatusConflict, http.StatusNotImplemented, http.StatusUnavailableForLegalReasons},
			Deprecated:          false,
			Stability:           handler.StabilityDevelopment,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceAuthClient.Scope(coretypes.VerbCreate)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceAuthClient,
			Verb:     coretypes.VerbCreate,
			Category: coretypes.ActionCategoryAccessControl,
			ID:       coretypes.ResponseJSONPath("data.id"),
			Selector: coretypes.WildcardSelector,
		}),
	)).Methods(http.MethodPost).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v1/auth_clients/{id}", handler.New(
		provider.authzMiddleware.CheckResources(provider.gate.On(flagger.FeatureUseAuthClient, provider.authClientHandler.Get), authtypes.SigNozAdminRoleName),
		handler.OpenAPIDef{
			ID:                  "GetAuthClient",
			Tags:                []string{"authclients"},
			Summary:             "Get auth client by ID",
			Description:         "Returns an auth client of the organisation by ID.",
			Request:             nil,
			RequestContentType:  "",
			Response:            new(authtypes.GettableAuthClient),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotFound},
			Deprecated:          false,
			Stability:           handler.StabilityDevelopment,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceAuthClient.Scope(coretypes.VerbRead)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceAuthClient,
			Verb:     coretypes.VerbRead,
			Category: coretypes.ActionCategoryAccessControl,
			ID:       coretypes.PathParam("id"),
			Selector: coretypes.IDSelector,
		}),
	)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v1/auth_clients/{id}", handler.New(
		provider.authzMiddleware.CheckResources(provider.gate.On(flagger.FeatureUseAuthClient, provider.authClientHandler.Update), authtypes.SigNozAdminRoleName),
		handler.OpenAPIDef{
			ID:                  "UpdateAuthClient",
			Tags:                []string{"authclients"},
			Summary:             "Update auth client",
			Description:         "Updates a custom auth client. Only the fields sent change; `name` and `clientId` cannot change. Managed auth clients cannot be updated.",
			Request:             new(authtypes.UpdatableAuthClient),
			RequestContentType:  "application/json",
			RequestExamples:     updateAuthClientExamples(),
			Response:            nil,
			ResponseContentType: "",
			SuccessStatusCode:   http.StatusNoContent,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotFound, http.StatusNotImplemented, http.StatusUnavailableForLegalReasons},
			Deprecated:          false,
			Stability:           handler.StabilityDevelopment,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceAuthClient.Scope(coretypes.VerbUpdate)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceAuthClient,
			Verb:     coretypes.VerbUpdate,
			Category: coretypes.ActionCategoryAccessControl,
			ID:       coretypes.PathParam("id"),
			Selector: coretypes.IDSelector,
		}),
	)).Methods(http.MethodPut).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v1/auth_clients/{id}", handler.New(
		provider.authzMiddleware.CheckResources(provider.gate.On(flagger.FeatureUseAuthClient, provider.authClientHandler.Delete), authtypes.SigNozAdminRoleName),
		handler.OpenAPIDef{
			ID:                  "DeleteAuthClient",
			Tags:                []string{"authclients"},
			Summary:             "Delete auth client",
			Description:         "Deletes a custom auth client. Managed auth clients cannot be deleted.",
			Request:             nil,
			RequestContentType:  "",
			Response:            nil,
			ResponseContentType: "",
			SuccessStatusCode:   http.StatusNoContent,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotFound, http.StatusNotImplemented, http.StatusUnavailableForLegalReasons},
			Deprecated:          false,
			Stability:           handler.StabilityDevelopment,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceAuthClient.Scope(coretypes.VerbDelete)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceAuthClient,
			Verb:     coretypes.VerbDelete,
			Category: coretypes.ActionCategoryAccessControl,
			ID:       coretypes.PathParam("id"),
			Selector: coretypes.IDSelector,
		}),
	)).Methods(http.MethodDelete).GetError(); err != nil {
		return err
	}

	return nil
}
