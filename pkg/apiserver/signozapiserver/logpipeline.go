package signozapiserver

import (
	"net/http"

	"github.com/SigNoz/signoz/pkg/http/handler"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/coretypes"
	"github.com/SigNoz/signoz/pkg/types/logpipelinetypes"
	"github.com/gorilla/mux"
)

func (provider *provider) addLogPipelineRoutes(router *mux.Router) error {
	if err := router.Handle("/api/v2/log_pipelines", handler.New(
		provider.authzMiddleware.CheckResources(provider.logPipelineHandler.List, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "ListLogPipelines",
			Tags:                []string{"logpipelines"},
			Summary:             "List log pipelines",
			Description:         "Returns the pipelines in the order they run, and whether the connected collectors run them. Deleted pipelines are returned only with state=deleted.",
			RequestQuery:        new(logpipelinetypes.ListLogPipelinesParams),
			Response:            new(logpipelinetypes.GettableLogPipelines),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest},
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

	if err := router.Handle("/api/v2/log_pipelines", handler.New(
		provider.authzMiddleware.CheckResources(provider.logPipelineHandler.Create, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName),
		handler.OpenAPIDef{
			ID:                  "CreateLogPipeline",
			Tags:                []string{"logpipelines"},
			Summary:             "Create log pipeline",
			Description:         "Creates a pipeline. It is always created as disabled, so it does not reach collectors until its state is set to enabled.",
			Request:             new(logpipelinetypes.PostableLogPipeline),
			RequestContentType:  "application/json",
			RequestExamples:     postableLogPipelineExamples(),
			Response:            new(logpipelinetypes.GettableLogPipeline),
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
			ID:       coretypes.ResponseJSONPath("data.id"),
			Selector: coretypes.WildcardSelector,
		}),
	)).Methods(http.MethodPost).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/log_pipelines/order", handler.New(
		provider.authzMiddleware.CheckResources(provider.logPipelineHandler.UpdateOrder, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName),
		handler.OpenAPIDef{
			ID:                 "UpdateLogPipelinesOrder",
			Tags:               []string{"logpipelines"},
			Summary:            "Reorder log pipelines",
			Description:        "Sets the order the pipelines run in. ids must list every pipeline that is not deleted. The new order reaches collectors at the next sync.",
			Request:            new(logpipelinetypes.UpdatableLogPipelineOrder),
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

	if err := router.Handle("/api/v2/log_pipelines/{id}", handler.New(
		provider.authzMiddleware.CheckResources(provider.logPipelineHandler.Get, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "GetLogPipeline",
			Tags:                []string{"logpipelines"},
			Summary:             "Get log pipeline",
			Description:         "Returns one pipeline by id.",
			Response:            new(logpipelinetypes.GettableLogPipeline),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotFound},
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourcePipeline.Scope(coretypes.VerbRead)}),
			Stability:           handler.StabilityDevelopment,
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourcePipeline,
			Verb:     coretypes.VerbRead,
			Category: coretypes.ActionCategoryDataAccess,
			ID:       coretypes.PathParam("id"),
			Selector: coretypes.IDSelector,
		}),
	)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/log_pipelines/{id}", handler.New(
		provider.authzMiddleware.CheckResources(provider.logPipelineHandler.Update, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName),
		handler.OpenAPIDef{
			ID:                  "UpdateLogPipeline",
			Tags:                []string{"logpipelines"},
			Summary:             "Update log pipeline",
			Description:         "Replaces the display name, filter and spec of a pipeline. The name and state are left as they are. If the pipeline is enabled, the change reaches collectors at the next sync.",
			Request:             new(logpipelinetypes.UpdatableLogPipeline),
			RequestContentType:  "application/json",
			RequestExamples:     updatableLogPipelineExamples(),
			Response:            new(logpipelinetypes.GettableLogPipeline),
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
			ID:       coretypes.PathParam("id"),
			Selector: coretypes.IDSelector,
		}),
	)).Methods(http.MethodPut).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/log_pipelines/{id}", handler.New(
		provider.authzMiddleware.CheckResources(provider.logPipelineHandler.Patch, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName),
		handler.OpenAPIDef{
			ID:                  "PatchLogPipeline",
			Tags:                []string{"logpipelines"},
			Summary:             "Patch log pipeline",
			Description:         "Enables or disables a pipeline, or restores a deleted one, without sending the rest of it. The change reaches collectors at the next sync.",
			Request:             new(logpipelinetypes.PatchableLogPipeline),
			RequestContentType:  "application/json",
			Response:            new(logpipelinetypes.GettableLogPipeline),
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
			ID:       coretypes.PathParam("id"),
			Selector: coretypes.IDSelector,
		}),
	)).Methods(http.MethodPatch).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/log_pipelines/{id}", handler.New(
		provider.authzMiddleware.CheckResources(provider.logPipelineHandler.Delete, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName),
		handler.OpenAPIDef{
			ID:                "DeleteLogPipeline",
			Tags:              []string{"logpipelines"},
			Summary:           "Delete log pipeline",
			Description:       "Moves a pipeline to the deleted state. Set its state to disabled to restore it.",
			RequestQuery:      new(logpipelinetypes.DeleteLogPipelineParams),
			SuccessStatusCode: http.StatusNoContent,
			ErrorStatusCodes:  []int{http.StatusBadRequest, http.StatusNotFound, http.StatusConflict},
			SecuritySchemes:   newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourcePipeline.Scope(coretypes.VerbDelete)}),
			Stability:         handler.StabilityDevelopment,
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourcePipeline,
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
