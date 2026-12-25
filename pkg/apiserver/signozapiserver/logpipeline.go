package signozapiserver

import (
	"net/http"

	"github.com/gorilla/mux"

	"github.com/SigNoz/signoz/pkg/http/handler"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/coretypes"
	"github.com/SigNoz/signoz/pkg/types/logpipelinetypes"
)

func (provider *provider) addLogPipelineRoutes(router *mux.Router) error {
	if err := router.Handle("/api/v2/log_pipelines", handler.New(
		provider.authzMiddleware.CheckResources(provider.logPipelineHandler.List, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "ListLogPipelines",
			Tags:                []string{"logpipelines"},
			Summary:             "List log pipelines",
			Description:         "Returns a page of the pipelines in the order they run. `query` is a filter expression over name, display_name, state, created_at and updated_at, for example `state = 'enabled'`; `limit`/`offset` pick the page.",
			RequestQuery:        new(logpipelinetypes.ListLogPipelinesParams),
			Response:            new(logpipelinetypes.ListableLogPipelines),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest},
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceLogPipeline.Scope(coretypes.VerbList)}),
			Stability:           handler.StabilityDevelopment,
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceLogPipeline,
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
			Description:         "Creates a pipeline. It is added last in the run order and always created as disabled, so it does not reach collectors until its state is set to enabled.",
			Request:             new(logpipelinetypes.PostableLogPipeline),
			RequestContentType:  "application/json",
			RequestExamples:     postableLogPipelineExamples(),
			Response:            new(logpipelinetypes.GettableLogPipeline),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusCreated,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotFound, http.StatusConflict},
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceLogPipeline.Scope(coretypes.VerbCreate)}),
			Stability:           handler.StabilityDevelopment,
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceLogPipeline,
			Verb:     coretypes.VerbCreate,
			Category: coretypes.ActionCategoryConfigurationChange,
			ID:       coretypes.ResponseJSONPath("data.id"),
			Selector: coretypes.WildcardSelector,
		}),
	)).Methods(http.MethodPost).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/log_pipelines/position", handler.New(
		provider.authzMiddleware.CheckResources(provider.logPipelineHandler.UpdatePosition, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName),
		handler.OpenAPIDef{
			ID:                 "UpdateLogPipelinesPosition",
			Tags:               []string{"logpipelines"},
			Summary:            "Reorder log pipelines",
			Description:        "Sets the order the pipelines run in. ids must list every pipeline. The new order reaches collectors at the next sync.",
			Request:            new(logpipelinetypes.UpdatableLogPipelinePosition),
			RequestContentType: "application/json",
			SuccessStatusCode:  http.StatusNoContent,
			ErrorStatusCodes:   []int{http.StatusBadRequest, http.StatusNotFound, http.StatusConflict},
			SecuritySchemes:    newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceLogPipeline.Scope(coretypes.VerbUpdate)}),
			Stability:          handler.StabilityDevelopment,
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceLogPipeline,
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
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceLogPipeline.Scope(coretypes.VerbRead)}),
			Stability:           handler.StabilityDevelopment,
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceLogPipeline,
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
			Description:         "Replaces the display name, filter, spec and state of a pipeline; the name stays. Send the state to enable or disable it. Changes reach collectors at the next sync.",
			Request:             new(logpipelinetypes.UpdatableLogPipeline),
			RequestContentType:  "application/json",
			RequestExamples:     updatableLogPipelineExamples(),
			Response:            new(logpipelinetypes.GettableLogPipeline),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotFound, http.StatusConflict},
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceLogPipeline.Scope(coretypes.VerbUpdate)}),
			Stability:           handler.StabilityDevelopment,
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceLogPipeline,
			Verb:     coretypes.VerbUpdate,
			Category: coretypes.ActionCategoryConfigurationChange,
			ID:       coretypes.PathParam("id"),
			Selector: coretypes.IDSelector,
		}),
	)).Methods(http.MethodPut).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/log_pipelines/{id}", handler.New(
		provider.authzMiddleware.CheckResources(provider.logPipelineHandler.Delete, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName),
		handler.OpenAPIDef{
			ID:                "DeleteLogPipeline",
			Tags:              []string{"logpipelines"},
			Summary:           "Delete log pipeline",
			Description:       "Deletes a pipeline. The change reaches collectors at the next sync.",
			SuccessStatusCode: http.StatusNoContent,
			ErrorStatusCodes:  []int{http.StatusBadRequest, http.StatusNotFound},
			SecuritySchemes:   newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceLogPipeline.Scope(coretypes.VerbDelete)}),
			Stability:         handler.StabilityDevelopment,
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceLogPipeline,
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
