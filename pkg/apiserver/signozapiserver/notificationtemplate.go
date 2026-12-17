package signozapiserver

import (
	"net/http"

	"github.com/SigNoz/signoz/pkg/http/handler"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/coretypes"
	"github.com/SigNoz/signoz/pkg/types/notificationtemplatetypes"
	"github.com/gorilla/mux"
)

func (provider *provider) addNotificationTemplateRoutes(router *mux.Router) error {
	if err := router.Handle("/api/v1/notification_templates", handler.New(
		provider.authzMiddleware.CheckResources(provider.notificationTemplateHandler.List, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "ListNotificationTemplates",
			Tags:                []string{"notificationtemplates"},
			Summary:             "List notification templates",
			Description:         "Returns the org's managed and custom notification templates, optionally filtered by alert type.",
			Request:             nil,
			RequestContentType:  "",
			RequestQuery:        new(notificationtemplatetypes.ListNotificationTemplatesQuery),
			Response:            new(notificationtemplatetypes.GettableNotificationTemplates),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest},
			Deprecated:          false,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceNotificationTemplate.Scope(coretypes.VerbList)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceNotificationTemplate,
			Verb:     coretypes.VerbList,
			Category: coretypes.ActionCategoryDataAccess,
			Selector: coretypes.WildcardSelector,
		}),
	)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v1/notification_templates", handler.New(
		provider.authzMiddleware.CheckResources(provider.notificationTemplateHandler.Create, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName),
		handler.OpenAPIDef{
			ID:                  "CreateNotificationTemplate",
			Tags:                []string{"notificationtemplates"},
			Summary:             "Create a notification template",
			Description:         "Creates a custom notification template. With isDefault, it replaces the current default of its alert type.",
			Request:             new(notificationtemplatetypes.PostableNotificationTemplate),
			RequestContentType:  "application/json",
			Response:            new(notificationtemplatetypes.NotificationTemplate),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusCreated,
			ErrorStatusCodes:    []int{http.StatusBadRequest},
			Deprecated:          false,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceNotificationTemplate.Scope(coretypes.VerbCreate)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceNotificationTemplate,
			Verb:     coretypes.VerbCreate,
			Category: coretypes.ActionCategoryConfigurationChange,
			ID:       coretypes.ResponseJSONPath("data.id"),
			Selector: coretypes.WildcardSelector,
		}),
	)).Methods(http.MethodPost).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v1/notification_templates/{id}", handler.New(
		provider.authzMiddleware.CheckResources(provider.notificationTemplateHandler.Get, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "GetNotificationTemplate",
			Tags:                []string{"notificationtemplates"},
			Summary:             "Get a notification template",
			Description:         "Returns a notification template by ID.",
			Request:             nil,
			RequestContentType:  "",
			Response:            new(notificationtemplatetypes.NotificationTemplate),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotFound},
			Deprecated:          false,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceNotificationTemplate.Scope(coretypes.VerbRead)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceNotificationTemplate,
			Verb:     coretypes.VerbRead,
			Category: coretypes.ActionCategoryDataAccess,
			ID:       coretypes.PathParam("id"),
			Selector: coretypes.IDSelector,
		}),
	)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v1/notification_templates/{id}", handler.New(
		provider.authzMiddleware.CheckResources(provider.notificationTemplateHandler.Update, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName),
		handler.OpenAPIDef{
			ID:                  "UpdateNotificationTemplate",
			Tags:                []string{"notificationtemplates"},
			Summary:             "Update a notification template",
			Description:         "Replaces a notification template. Managed templates take only isDefault and ignore the other fields. Setting isDefault replaces the current default of the alert type; unsetting it on the current default is rejected.",
			Request:             new(notificationtemplatetypes.UpdatableNotificationTemplate),
			RequestContentType:  "application/json",
			Response:            new(notificationtemplatetypes.NotificationTemplate),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotFound},
			Deprecated:          false,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceNotificationTemplate.Scope(coretypes.VerbUpdate)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceNotificationTemplate,
			Verb:     coretypes.VerbUpdate,
			Category: coretypes.ActionCategoryConfigurationChange,
			ID:       coretypes.PathParam("id"),
			Selector: coretypes.IDSelector,
		}),
	)).Methods(http.MethodPut).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v1/notification_templates/{id}", handler.New(
		provider.authzMiddleware.CheckResources(provider.notificationTemplateHandler.Delete, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName),
		handler.OpenAPIDef{
			ID:                  "DeleteNotificationTemplate",
			Tags:                []string{"notificationtemplates"},
			Summary:             "Delete a notification template",
			Description:         "Deletes a custom notification template. When it was the default, the managed template of its alert type becomes the default. Managed templates can't be deleted.",
			Request:             nil,
			RequestContentType:  "",
			Response:            nil,
			ResponseContentType: "",
			SuccessStatusCode:   http.StatusNoContent,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusForbidden, http.StatusNotFound},
			Deprecated:          false,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceNotificationTemplate.Scope(coretypes.VerbDelete)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceNotificationTemplate,
			Verb:     coretypes.VerbDelete,
			Category: coretypes.ActionCategoryConfigurationChange,
			ID:       coretypes.PathParam("id"),
			Selector: coretypes.IDSelector,
		}),
	)).Methods(http.MethodDelete).GetError(); err != nil {
		return err
	}

	return nil
}
