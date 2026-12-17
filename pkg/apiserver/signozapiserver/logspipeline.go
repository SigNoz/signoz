package signozapiserver

import (
	"net/http"

	"github.com/SigNoz/signoz/pkg/flagger"
	"github.com/SigNoz/signoz/pkg/http/handler"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/coretypes"
	"github.com/SigNoz/signoz/pkg/types/logspipelinetypes"
	"github.com/gorilla/mux"
)

func (provider *provider) addLogsPipelineRoutes(router *mux.Router) error {
	if err := router.Handle("/api/v2/logs/pipelines", handler.New(
		provider.authzMiddleware.CheckResources(provider.gate.On(flagger.FeatureEnableLogsPipelinesV2, provider.logsPipelineHandler.List), authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "ListLogsPipelines",
			Tags:                []string{"logspipelines"},
			Summary:             "List logs pipelines",
			Description:         "Returns the pipelines in the order they run, and whether the connected collectors run them. Deleted pipelines are returned only with state=deleted.",
			RequestQuery:        new(logspipelinetypes.ListPipelinesParams),
			Response:            new(logspipelinetypes.GettablePipelines),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotFound},
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourcePipeline.Scope(coretypes.VerbList)}),
			Stability:           handler.StabilityDevelopment,
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourcePipeline,
			Verb:     coretypes.VerbList,
			Category: coretypes.ActionCategoryDataAccess,
			Selector: coretypes.WildcardSelector,
		}),
	)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/logs/pipelines", handler.New(
		provider.authzMiddleware.CheckResources(provider.gate.On(flagger.FeatureEnableLogsPipelinesV2, provider.logsPipelineHandler.Create), authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName),
		handler.OpenAPIDef{
			ID:                  "CreateLogsPipeline",
			Tags:                []string{"logspipelines"},
			Summary:             "Create logs pipeline",
			Description:         "Creates a pipeline. It is always created as disabled, so it does not reach collectors until its state is set to enabled.",
			Request:             new(logspipelinetypes.PostablePipeline),
			RequestContentType:  "application/json",
			RequestExamples:     postableLogsPipelineExamples(),
			Response:            new(logspipelinetypes.GettablePipeline),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusCreated,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotFound, http.StatusConflict},
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourcePipeline.Scope(coretypes.VerbCreate)}),
			Stability:           handler.StabilityDevelopment,
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourcePipeline,
			Verb:     coretypes.VerbCreate,
			Category: coretypes.ActionCategoryConfigurationChange,
			ID:       coretypes.ResponseJSONPath("data.name"),
			Selector: coretypes.WildcardSelector,
		}),
	)).Methods(http.MethodPost).GetError(); err != nil {
		return err
	}

	// Registered before the {name} routes, which would match it too.
	if err := router.Handle("/api/v2/logs/pipelines/order", handler.New(
		provider.authzMiddleware.CheckResources(provider.gate.On(flagger.FeatureEnableLogsPipelinesV2, provider.logsPipelineHandler.UpdateOrder), authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName),
		handler.OpenAPIDef{
			ID:                 "UpdateLogsPipelinesOrder",
			Tags:               []string{"logspipelines"},
			Summary:            "Reorder logs pipelines",
			Description:        "Sets the order the pipelines run in. names must list every pipeline that is not deleted. The new order reaches collectors at the next sync.",
			Request:            new(logspipelinetypes.UpdatablePipelineOrder),
			RequestContentType: "application/json",
			SuccessStatusCode:  http.StatusNoContent,
			ErrorStatusCodes:   []int{http.StatusBadRequest, http.StatusNotFound, http.StatusConflict},
			SecuritySchemes:    newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourcePipeline.Scope(coretypes.VerbUpdate)}),
			Stability:          handler.StabilityDevelopment,
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourcePipeline,
			Verb:     coretypes.VerbUpdate,
			Category: coretypes.ActionCategoryConfigurationChange,
			Selector: coretypes.WildcardSelector,
		}),
	)).Methods(http.MethodPut).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/logs/pipelines/{name}", handler.New(
		provider.authzMiddleware.CheckResources(provider.gate.On(flagger.FeatureEnableLogsPipelinesV2, provider.logsPipelineHandler.Get), authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "GetLogsPipeline",
			Tags:                []string{"logspipelines"},
			Summary:             "Get logs pipeline",
			Description:         "Returns one pipeline by name.",
			Response:            new(logspipelinetypes.GettablePipeline),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusNotFound},
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourcePipeline.Scope(coretypes.VerbRead)}),
			Stability:           handler.StabilityDevelopment,
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourcePipeline,
			Verb:     coretypes.VerbRead,
			Category: coretypes.ActionCategoryDataAccess,
			ID:       coretypes.PathParam("name"),
			Selector: coretypes.WildcardSelector,
		}),
	)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/logs/pipelines/{name}", handler.New(
		provider.authzMiddleware.CheckResources(provider.gate.On(flagger.FeatureEnableLogsPipelinesV2, provider.logsPipelineHandler.Update), authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName),
		handler.OpenAPIDef{
			ID:                  "UpdateLogsPipeline",
			Tags:                []string{"logspipelines"},
			Summary:             "Update logs pipeline",
			Description:         "Replaces the display name, filter and spec of a pipeline. If the pipeline is enabled, the change reaches collectors at the next sync.",
			Request:             new(logspipelinetypes.UpdatablePipeline),
			RequestContentType:  "application/json",
			RequestExamples:     updatableLogsPipelineExamples(),
			Response:            new(logspipelinetypes.GettablePipeline),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotFound, http.StatusConflict},
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourcePipeline.Scope(coretypes.VerbUpdate)}),
			Stability:           handler.StabilityDevelopment,
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourcePipeline,
			Verb:     coretypes.VerbUpdate,
			Category: coretypes.ActionCategoryConfigurationChange,
			ID:       coretypes.PathParam("name"),
			Selector: coretypes.WildcardSelector,
		}),
	)).Methods(http.MethodPut).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/logs/pipelines/{name}/state", handler.New(
		provider.authzMiddleware.CheckResources(provider.gate.On(flagger.FeatureEnableLogsPipelinesV2, provider.logsPipelineHandler.UpdateState), authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName),
		handler.OpenAPIDef{
			ID:                  "UpdateLogsPipelineState",
			Tags:                []string{"logspipelines"},
			Summary:             "Update logs pipeline state",
			Description:         "Enables, disables, deletes or restores a pipeline. The change reaches collectors at the next sync.",
			Request:             new(logspipelinetypes.UpdatablePipelineState),
			RequestContentType:  "application/json",
			Response:            new(logspipelinetypes.GettablePipeline),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotFound, http.StatusConflict},
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourcePipeline.Scope(coretypes.VerbUpdate)}),
			Stability:           handler.StabilityDevelopment,
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourcePipeline,
			Verb:     coretypes.VerbUpdate,
			Category: coretypes.ActionCategoryConfigurationChange,
			ID:       coretypes.PathParam("name"),
			Selector: coretypes.WildcardSelector,
		}),
	)).Methods(http.MethodPut).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/logs/pipelines/{name}", handler.New(
		provider.authzMiddleware.CheckResources(provider.gate.On(flagger.FeatureEnableLogsPipelinesV2, provider.logsPipelineHandler.Delete), authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName),
		handler.OpenAPIDef{
			ID:                "DeleteLogsPipeline",
			Tags:              []string{"logspipelines"},
			Summary:           "Delete logs pipeline",
			Description:       "Moves a pipeline to the deleted state. Set its state to disabled to restore it.",
			RequestQuery:      new(logspipelinetypes.DeletePipelineParams),
			SuccessStatusCode: http.StatusNoContent,
			ErrorStatusCodes:  []int{http.StatusBadRequest, http.StatusNotFound, http.StatusConflict},
			SecuritySchemes:   newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourcePipeline.Scope(coretypes.VerbDelete)}),
			Stability:         handler.StabilityDevelopment,
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourcePipeline,
			Verb:     coretypes.VerbDelete,
			Category: coretypes.ActionCategoryConfigurationChange,
			ID:       coretypes.PathParam("name"),
			Selector: coretypes.WildcardSelector,
		}),
	)).Methods(http.MethodDelete).GetError(); err != nil {
		return err
	}

	return nil
}
