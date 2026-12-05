package signozapiserver

import (
	"net/http"

	"github.com/SigNoz/signoz/pkg/http/handler"
	"github.com/SigNoz/signoz/pkg/ruler"
	"github.com/SigNoz/signoz/pkg/types"
	"github.com/SigNoz/signoz/pkg/types/alertmanagertypes"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/coretypes"
	"github.com/gorilla/mux"
)

func (provider *provider) addAlertmanagerRoutes(router *mux.Router) error {
	if err := router.Handle("/api/v1/channels", handler.New(provider.authzMiddleware.ViewAccess(provider.alertmanagerHandler.ListChannels), handler.OpenAPIDef{
		ID:                  "ListChannels",
		Tags:                []string{"channels"},
		Summary:             "List notification channels",
		Description:         "Deprecated: use GET /api/v2/notification_channels instead. This endpoint lists all notification channels for the organization",
		Request:             nil,
		RequestContentType:  "",
		Response:            make([]*alertmanagertypes.Channel, 0),
		ResponseContentType: "application/json",
		SuccessStatusCode:   http.StatusOK,
		ErrorStatusCodes:    []int{},
		Deprecated:          true,
		SecuritySchemes:     newSecuritySchemes(types.RoleViewer),
	})).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v1/channels/{id}", handler.New(provider.authzMiddleware.ViewAccess(provider.alertmanagerHandler.GetChannelByID), handler.OpenAPIDef{
		ID:                  "GetChannelByID",
		Tags:                []string{"channels"},
		Summary:             "Get notification channel by ID",
		Description:         "Deprecated: use GET /api/v2/notification_channels/{id} instead. This endpoint returns a notification channel by ID",
		Request:             nil,
		RequestContentType:  "",
		Response:            new(alertmanagertypes.Channel),
		ResponseContentType: "application/json",
		SuccessStatusCode:   http.StatusOK,
		ErrorStatusCodes:    []int{http.StatusNotFound},
		Deprecated:          true,
		SecuritySchemes:     newSecuritySchemes(types.RoleViewer),
	})).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v1/channels", handler.New(provider.authzMiddleware.AdminAccess(provider.alertmanagerHandler.CreateChannel), handler.OpenAPIDef{
		ID:                  "CreateChannel",
		Tags:                []string{"channels"},
		Summary:             "Create notification channel",
		Description:         "Deprecated: use POST /api/v2/notification_channels instead. This endpoint creates a notification channel",
		Request:             new(alertmanagertypes.PostableChannel),
		RequestContentType:  "application/json",
		Response:            new(alertmanagertypes.Channel),
		ResponseContentType: "application/json",
		SuccessStatusCode:   http.StatusCreated,
		ErrorStatusCodes:    []int{http.StatusBadRequest},
		Deprecated:          true,
		SecuritySchemes:     newSecuritySchemes(types.RoleAdmin),
	})).Methods(http.MethodPost).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v1/channels/{id}", handler.New(provider.authzMiddleware.AdminAccess(provider.alertmanagerHandler.UpdateChannelByID), handler.OpenAPIDef{
		ID:                  "UpdateChannelByID",
		Tags:                []string{"channels"},
		Summary:             "Update notification channel",
		Description:         "Deprecated: use PUT /api/v2/notification_channels/{id} instead. This endpoint updates a notification channel by ID",
		Request:             new(alertmanagertypes.Receiver),
		RequestContentType:  "application/json",
		Response:            nil,
		ResponseContentType: "",
		SuccessStatusCode:   http.StatusNoContent,
		ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotFound},
		Deprecated:          true,
		SecuritySchemes:     newSecuritySchemes(types.RoleAdmin),
	})).Methods(http.MethodPut).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v1/channels/{id}", handler.New(provider.authzMiddleware.AdminAccess(provider.alertmanagerHandler.DeleteChannelByID), handler.OpenAPIDef{
		ID:                  "DeleteChannelByID",
		Tags:                []string{"channels"},
		Summary:             "Delete notification channel",
		Description:         "Deprecated: use DELETE /api/v2/notification_channels/{id} instead. This endpoint deletes a notification channel by ID",
		Request:             nil,
		RequestContentType:  "",
		Response:            nil,
		ResponseContentType: "",
		SuccessStatusCode:   http.StatusNoContent,
		ErrorStatusCodes:    []int{http.StatusNotFound},
		Deprecated:          true,
		SecuritySchemes:     newSecuritySchemes(types.RoleAdmin),
	})).Methods(http.MethodDelete).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v1/channels/test", handler.New(provider.authzMiddleware.EditAccess(provider.alertmanagerHandler.TestReceiver), handler.OpenAPIDef{
		ID:                  "TestChannel",
		Tags:                []string{"channels"},
		Summary:             "Test notification channel",
		Description:         "Deprecated: use POST /api/v2/notification_channels/test instead. This endpoint tests a notification channel by sending a test notification",
		Request:             new(alertmanagertypes.Receiver),
		RequestContentType:  "application/json",
		Response:            nil,
		ResponseContentType: "",
		SuccessStatusCode:   http.StatusNoContent,
		ErrorStatusCodes:    []int{http.StatusBadRequest},
		Deprecated:          true,
		SecuritySchemes:     newSecuritySchemes(types.RoleEditor),
	})).Methods(http.MethodPost).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v1/testChannel", handler.New(provider.authzMiddleware.EditAccess(provider.alertmanagerHandler.TestReceiver), handler.OpenAPIDef{
		ID:                  "TestChannelDeprecated",
		Tags:                []string{"channels"},
		Summary:             "Test notification channel (deprecated)",
		Description:         "Deprecated: use POST /api/v1/channels/test instead.",
		Request:             new(alertmanagertypes.Receiver),
		RequestContentType:  "application/json",
		Response:            nil,
		ResponseContentType: "",
		SuccessStatusCode:   http.StatusNoContent,
		ErrorStatusCodes:    []int{http.StatusBadRequest},
		Deprecated:          true,
		SecuritySchemes:     newSecuritySchemes(types.RoleEditor),
	})).Methods(http.MethodPost).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/notification_channels", handler.New(
		provider.authzMiddleware.CheckResources(provider.alertmanagerHandler.CreateNotificationChannel, authtypes.SigNozAdminRoleName),
		handler.OpenAPIDef{
			ID:                  "CreateNotificationChannel",
			Tags:                []string{"channels"},
			Summary:             "Create notification channel",
			Description:         "This endpoint creates a notification channel",
			Request:             new(alertmanagertypes.PostableNotificationChannel),
			RequestContentType:  "application/json",
			RequestExamples:     createNotificationChannelExamples(),
			Response:            new(alertmanagertypes.GettableNotificationChannel),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusCreated,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusConflict},
			Deprecated:          false,
			Stability:           handler.StabilityDevelopment,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceNotificationChannel.Scope(coretypes.VerbCreate)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceNotificationChannel,
			Verb:     coretypes.VerbCreate,
			Category: coretypes.ActionCategoryConfigurationChange,
			ID:       coretypes.ResponseJSONPath("data.id"),
			Selector: coretypes.WildcardSelector,
		}),
	)).Methods(http.MethodPost).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/notification_channels", handler.New(
		provider.authzMiddleware.CheckResources(provider.alertmanagerHandler.ListNotificationChannels, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "ListNotificationChannels",
			Tags:                []string{"channels"},
			Summary:             "List notification channels",
			Description:         "Returns a page of notification channels for the org. Each entry carries the channel's identity and kind but not its configuration; fetch a channel by ID for that. Supports a case-insensitive display name search (`query`), a kind filter (`kind`), sort (`updated_at`/`created_at`/`name`), order (`asc`/`desc`), and offset-based pagination (`limit`/`offset`).",
			Request:             nil,
			RequestQuery:        new(alertmanagertypes.ListChannelsParams),
			RequestContentType:  "",
			Response:            new(alertmanagertypes.ListableNotificationChannel),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest},
			Deprecated:          false,
			Stability:           handler.StabilityDevelopment,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceNotificationChannel.Scope(coretypes.VerbList)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceNotificationChannel,
			Verb:     coretypes.VerbList,
			Category: coretypes.ActionCategoryDataAccess,
			Selector: coretypes.WildcardSelector,
		}),
	)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/notification_channels/{id}", handler.New(
		provider.authzMiddleware.CheckResources(provider.alertmanagerHandler.GetNotificationChannel, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "GetNotificationChannel",
			Tags:                []string{"channels"},
			Summary:             "Get notification channel by ID",
			Description:         "This endpoint returns a notification channel by ID. A channel written by the v1 API can carry a configuration this API does not model.",
			Request:             nil,
			RequestContentType:  "",
			Response:            new(alertmanagertypes.GettableNotificationChannel),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotFound},
			Deprecated:          false,
			Stability:           handler.StabilityDevelopment,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceNotificationChannel.Scope(coretypes.VerbRead)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceNotificationChannel,
			Verb:     coretypes.VerbRead,
			Category: coretypes.ActionCategoryDataAccess,
			ID:       coretypes.PathParam("id"),
			Selector: coretypes.IDSelector,
		}),
	)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/notification_channels/{id}", handler.New(
		provider.authzMiddleware.CheckResources(provider.alertmanagerHandler.UpdateNotificationChannel, authtypes.SigNozAdminRoleName),
		handler.OpenAPIDef{
			ID:                  "UpdateNotificationChannel",
			Tags:                []string{"channels"},
			Summary:             "Update notification channel",
			Description:         "This endpoint replaces a notification channel's configuration in full. Neither name is part of the request body: both are immutable. The kind may change, which replaces the channel's notifier configuration.",
			Request:             new(alertmanagertypes.UpdatableNotificationChannel),
			RequestContentType:  "application/json",
			RequestExamples:     updateNotificationChannelExamples(),
			Response:            new(alertmanagertypes.GettableNotificationChannel),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotFound},
			Deprecated:          false,
			Stability:           handler.StabilityDevelopment,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceNotificationChannel.Scope(coretypes.VerbUpdate)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceNotificationChannel,
			Verb:     coretypes.VerbUpdate,
			Category: coretypes.ActionCategoryConfigurationChange,
			ID:       coretypes.PathParam("id"),
			Selector: coretypes.IDSelector,
		}),
	)).Methods(http.MethodPut).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/notification_channels/{id}", handler.New(
		provider.authzMiddleware.CheckResources(provider.alertmanagerHandler.DeleteNotificationChannel, authtypes.SigNozAdminRoleName),
		handler.OpenAPIDef{
			ID:                  "DeleteNotificationChannel",
			Tags:                []string{"channels"},
			Summary:             "Delete notification channel",
			Description:         "This endpoint deletes a notification channel by ID",
			Request:             nil,
			RequestContentType:  "",
			Response:            nil,
			ResponseContentType: "",
			SuccessStatusCode:   http.StatusNoContent,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotFound},
			Deprecated:          false,
			Stability:           handler.StabilityDevelopment,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceNotificationChannel.Scope(coretypes.VerbDelete)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceNotificationChannel,
			Verb:     coretypes.VerbDelete,
			Category: coretypes.ActionCategoryConfigurationChange,
			ID:       coretypes.PathParam("id"),
			Selector: coretypes.IDSelector,
		}),
	)).Methods(http.MethodDelete).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/notification_channels/{id}/repair", handler.New(
		provider.authzMiddleware.CheckResources(provider.alertmanagerHandler.RepairNotificationChannel, authtypes.SigNozAdminRoleName),
		handler.OpenAPIDef{
			ID:                  "RepairNotificationChannel",
			Tags:                []string{"channels"},
			Summary:             "Repair notification channel",
			Description:         "This endpoint diagnoses a stored channel that the v2 API cannot read and applies the fitting action: a channel carrying several notifier configurations is split into one channel per configuration, keeping this ID for the first; a channel whose notifier kind v2 does not model is deleted; a channel with an empty stored type has it rewritten from its data. A delete is refused while a routing policy still names the channel. Nothing is written unless apply=true; by default the response only shows what would happen.",
			Request:             nil,
			RequestQuery:        new(alertmanagertypes.RepairChannelParams),
			RequestContentType:  "",
			Response:            new(alertmanagertypes.ChannelRepair),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotFound},
			Deprecated:          false,
			Stability:           handler.StabilityDevelopment,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceNotificationChannel.Scope(coretypes.VerbUpdate)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceNotificationChannel,
			Verb:     coretypes.VerbUpdate,
			Category: coretypes.ActionCategoryConfigurationChange,
			ID:       coretypes.PathParam("id"),
			Selector: coretypes.IDSelector,
		}),
	)).Methods(http.MethodPost).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/notification_channels/test", handler.New(
		provider.authzMiddleware.CheckResources(provider.alertmanagerHandler.TestNotificationChannel, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName),
		handler.OpenAPIDef{
			ID:                  "TestNotificationChannel",
			Tags:                []string{"channels"},
			Summary:             "Test notification channel",
			Description:         "This endpoint sends a test notification for the configuration in the request body. The channel need not exist and nothing is persisted, so the body carries a configuration only.",
			Request:             new(alertmanagertypes.TestableNotificationChannel),
			RequestContentType:  "application/json",
			RequestExamples:     testNotificationChannelExamples(),
			Response:            nil,
			ResponseContentType: "",
			SuccessStatusCode:   http.StatusNoContent,
			ErrorStatusCodes:    []int{http.StatusBadRequest},
			Deprecated:          false,
			Stability:           handler.StabilityDevelopment,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceNotificationChannel.Scope(coretypes.VerbCreate)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceNotificationChannel,
			Verb:     coretypes.VerbCreate,
			Category: coretypes.ActionCategoryConfigurationChange,
			Selector: coretypes.WildcardSelector,
		}),
	)).Methods(http.MethodPost).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v1/route_policies", handler.New(
		provider.authzMiddleware.CheckResources(provider.alertmanagerHandler.GetAllRoutePolicies, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "GetAllRoutePolicies",
			Tags:                []string{"routepolicies"},
			Summary:             "List route policies",
			Description:         "This endpoint lists all route policies for the organization",
			Response:            make([]*alertmanagertypes.GettableRoutePolicy, 0),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceRoutePolicy.Scope(coretypes.VerbList)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceRoutePolicy,
			Verb:     coretypes.VerbList,
			Category: coretypes.ActionCategoryDataAccess,
			Selector: coretypes.WildcardSelector,
		}),
	)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v1/route_policies/{id}", handler.New(
		provider.authzMiddleware.CheckResources(provider.alertmanagerHandler.GetRoutePolicyByID, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "GetRoutePolicyByID",
			Tags:                []string{"routepolicies"},
			Summary:             "Get route policy by ID",
			Description:         "This endpoint returns a route policy by ID",
			Response:            new(alertmanagertypes.GettableRoutePolicy),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusNotFound},
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceRoutePolicy.Scope(coretypes.VerbRead)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceRoutePolicy,
			Verb:     coretypes.VerbRead,
			Category: coretypes.ActionCategoryDataAccess,
			ID:       coretypes.PathParam("id"),
			Selector: coretypes.IDSelector,
		}),
	)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v1/route_policies", handler.New(
		provider.authzMiddleware.CheckResources(provider.alertmanagerHandler.CreateRoutePolicy, authtypes.SigNozAdminRoleName),
		handler.OpenAPIDef{
			ID:                  "CreateRoutePolicy",
			Tags:                []string{"routepolicies"},
			Summary:             "Create route policy",
			Description:         "This endpoint creates a route policy",
			Request:             new(alertmanagertypes.PostableRoutePolicy),
			RequestContentType:  "application/json",
			Response:            new(alertmanagertypes.GettableRoutePolicy),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusCreated,
			ErrorStatusCodes:    []int{http.StatusBadRequest},
			SecuritySchemes: newScopedSecuritySchemes([]string{
				coretypes.ResourceMetaResourceRoutePolicy.Scope(coretypes.VerbCreate),
				coretypes.ResourceMetaResourceRoutePolicy.Scope(coretypes.VerbAttach),
				coretypes.ResourceMetaResourceNotificationChannel.Scope(coretypes.VerbAttach),
			}),
		},
		handler.WithResourceDefs(
			handler.BasicResourceDef{
				Resource: coretypes.ResourceMetaResourceRoutePolicy,
				Verb:     coretypes.VerbCreate,
				Category: coretypes.ActionCategoryConfigurationChange,
				ID:       coretypes.ResponseJSONPath("data.id"),
				Selector: coretypes.WildcardSelector,
			},
			handler.AttachDetachSiblingResourceDef{
				Verb:           coretypes.VerbAttach,
				Category:       coretypes.ActionCategoryConfigurationChange,
				SourceResource: coretypes.ResourceMetaResourceRoutePolicy,
				SourceIDs:      coretypes.OneID(coretypes.ResponseJSONPath("data.id")),
				SourceSelector: coretypes.WildcardSelector,
				TargetResource: coretypes.ResourceMetaResourceNotificationChannel,
				TargetIDs:      ruler.NewCreateRoutePolicyChannelAttachExtractor(provider.alertmanagerService),
				TargetSelector: coretypes.IDSelector,
			},
		),
	)).Methods(http.MethodPost).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v1/route_policies/{id}", handler.New(
		provider.authzMiddleware.CheckResources(provider.alertmanagerHandler.UpdateRoutePolicy, authtypes.SigNozAdminRoleName),
		handler.OpenAPIDef{
			ID:                  "UpdateRoutePolicy",
			Tags:                []string{"routepolicies"},
			Summary:             "Update route policy",
			Description:         "This endpoint updates a route policy by ID",
			Request:             new(alertmanagertypes.PostableRoutePolicy),
			RequestContentType:  "application/json",
			Response:            new(alertmanagertypes.GettableRoutePolicy),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotFound},
			SecuritySchemes: newScopedSecuritySchemes([]string{
				coretypes.ResourceMetaResourceRoutePolicy.Scope(coretypes.VerbUpdate),
				coretypes.ResourceMetaResourceRoutePolicy.Scope(coretypes.VerbAttach),
				coretypes.ResourceMetaResourceRoutePolicy.Scope(coretypes.VerbDetach),
				coretypes.ResourceMetaResourceNotificationChannel.Scope(coretypes.VerbAttach),
				coretypes.ResourceMetaResourceNotificationChannel.Scope(coretypes.VerbDetach),
			}),
		},
		handler.WithResourceDefs(
			handler.BasicResourceDef{
				Resource: coretypes.ResourceMetaResourceRoutePolicy,
				Verb:     coretypes.VerbUpdate,
				Category: coretypes.ActionCategoryConfigurationChange,
				ID:       coretypes.PathParam("id"),
				Selector: coretypes.IDSelector,
			},
			handler.AttachDetachSiblingResourceDef{
				Verb:           coretypes.VerbAttach,
				Category:       coretypes.ActionCategoryConfigurationChange,
				SourceResource: coretypes.ResourceMetaResourceRoutePolicy,
				SourceIDs:      coretypes.OneID(coretypes.PathParam("id")),
				SourceSelector: coretypes.IDSelector,
				TargetResource: coretypes.ResourceMetaResourceNotificationChannel,
				TargetIDs:      ruler.NewUpdateRoutePolicyChannelAttachExtractor(provider.alertmanagerService),
				TargetSelector: coretypes.IDSelector,
			},
			handler.AttachDetachSiblingResourceDef{
				Verb:           coretypes.VerbDetach,
				Category:       coretypes.ActionCategoryConfigurationChange,
				SourceResource: coretypes.ResourceMetaResourceRoutePolicy,
				SourceIDs:      coretypes.OneID(coretypes.PathParam("id")),
				SourceSelector: coretypes.IDSelector,
				TargetResource: coretypes.ResourceMetaResourceNotificationChannel,
				TargetIDs:      ruler.NewUpdateRoutePolicyChannelDetachExtractor(provider.alertmanagerService),
				TargetSelector: coretypes.IDSelector,
			},
		),
	)).Methods(http.MethodPut).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v1/route_policies/{id}", handler.New(
		provider.authzMiddleware.CheckResources(provider.alertmanagerHandler.DeleteRoutePolicyByID, authtypes.SigNozAdminRoleName),
		handler.OpenAPIDef{
			ID:                "DeleteRoutePolicyByID",
			Tags:              []string{"routepolicies"},
			Summary:           "Delete route policy",
			Description:       "This endpoint deletes a route policy by ID",
			SuccessStatusCode: http.StatusNoContent,
			ErrorStatusCodes:  []int{http.StatusNotFound},
			SecuritySchemes:   newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceRoutePolicy.Scope(coretypes.VerbDelete)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceRoutePolicy,
			Verb:     coretypes.VerbDelete,
			Category: coretypes.ActionCategoryConfigurationChange,
			ID:       coretypes.PathParam("id"),
			Selector: coretypes.IDSelector,
		}),
	)).Methods(http.MethodDelete).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v1/alerts", handler.New(provider.authzMiddleware.ViewAccess(provider.alertmanagerHandler.GetAlerts), handler.OpenAPIDef{
		ID:                  "GetAlerts",
		Tags:                []string{"alerts"},
		Summary:             "Get alerts",
		Description:         "This endpoint returns alerts for the organization",
		Request:             nil,
		RequestContentType:  "",
		Response:            make(alertmanagertypes.DeprecatedGettableAlerts, 0),
		ResponseContentType: "application/json",
		SuccessStatusCode:   http.StatusOK,
		ErrorStatusCodes:    []int{},
		Deprecated:          false,
		SecuritySchemes:     newSecuritySchemes(types.RoleViewer),
	})).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	return nil
}
