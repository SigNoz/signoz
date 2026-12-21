package signozapiserver

import (
	"net/http"

	"github.com/gorilla/mux"

	"github.com/SigNoz/signoz/pkg/http/handler"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/coretypes"
	"github.com/SigNoz/signoz/pkg/types/derivedmetrictypes"
)

func (provider *provider) addDerivedMetricRoutes(router *mux.Router) error {
	if err := router.Handle("/api/v2/derived_metrics/preview", handler.New(
		provider.authzMiddleware.CheckResources(provider.derivedMetricHandler.Preview, authtypes.SigNozAdminRoleName),
		handler.OpenAPIDef{
			ID:                  "PreviewDerivedMetric",
			Tags:                []string{"derivedmetrics"},
			Summary:             "Preview derived metric label combinations",
			Description:         "Counts the label combinations among the spans or log records the filter matched over the last hour: the number create compares with `maxCombinations`. Labels resolve as they do on create.",
			Request:             new(derivedmetrictypes.PostablePreview),
			RequestContentType:  "application/json",
			RequestExamples:     previewDerivedMetricExamples(),
			Response:            new(derivedmetrictypes.GettablePreview),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotImplemented, http.StatusUnavailableForLegalReasons},
			Deprecated:          false,
			Stability:           handler.StabilityDevelopment,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceDerivedMetric.Scope(coretypes.VerbCreate)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceDerivedMetric,
			Verb:     coretypes.VerbCreate,
			Category: coretypes.ActionCategoryDataAccess,
			Selector: coretypes.WildcardSelector,
		}),
	)).Methods(http.MethodPost).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/derived_metrics", handler.New(
		provider.authzMiddleware.CheckResources(provider.derivedMetricHandler.Create, authtypes.SigNozAdminRoleName),
		handler.OpenAPIDef{
			ID:                  "CreateDerivedMetric",
			Tags:                []string{"derivedmetrics"},
			Summary:             "Create derived metric",
			Description:         "Creates a definition that makes collectors measure the matching spans or log records as a metric, and returns it. The name must start with `signoz.derived.` and must not belong to an existing metric or definition. A filter the translator cannot express, or labels above `maxCombinations` over the last hour, are refused.",
			Request:             new(derivedmetrictypes.PostableDefinition),
			RequestContentType:  "application/json",
			RequestExamples:     createDerivedMetricExamples(),
			Response:            new(derivedmetrictypes.Definition),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusCreated,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusConflict, http.StatusNotImplemented, http.StatusUnavailableForLegalReasons},
			Deprecated:          false,
			Stability:           handler.StabilityDevelopment,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceDerivedMetric.Scope(coretypes.VerbCreate)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceDerivedMetric,
			Verb:     coretypes.VerbCreate,
			Category: coretypes.ActionCategoryConfigurationChange,
			ID:       coretypes.ResponseJSONPath("data.id"),
			Selector: coretypes.WildcardSelector,
		}),
	)).Methods(http.MethodPost).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/derived_metrics", handler.New(
		provider.authzMiddleware.CheckResources(provider.derivedMetricHandler.List, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "ListDerivedMetrics",
			Tags:                []string{"derivedmetrics"},
			Summary:             "List derived metrics",
			Description:         "Returns a page of the organisation's active derived metric definitions. `sort`/`order` pick the ordering and `limit`/`offset` the page.",
			Request:             nil,
			RequestQuery:        new(derivedmetrictypes.ListDefinitionsParams),
			RequestContentType:  "",
			Response:            new(derivedmetrictypes.ListableDefinitions),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotImplemented, http.StatusUnavailableForLegalReasons},
			Deprecated:          false,
			Stability:           handler.StabilityDevelopment,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceDerivedMetric.Scope(coretypes.VerbList)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceDerivedMetric,
			Verb:     coretypes.VerbList,
			Category: coretypes.ActionCategoryDataAccess,
			Selector: coretypes.WildcardSelector,
		}),
	)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/derived_metrics/{id}", handler.New(
		provider.authzMiddleware.CheckResources(provider.derivedMetricHandler.Get, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "GetDerivedMetric",
			Tags:                []string{"derivedmetrics"},
			Summary:             "Get derived metric by ID",
			Description:         "Returns a derived metric definition by ID, including a deleted one, whose `deletedAt` is set.",
			Request:             nil,
			RequestContentType:  "",
			Response:            new(derivedmetrictypes.Definition),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotFound, http.StatusNotImplemented, http.StatusUnavailableForLegalReasons},
			Deprecated:          false,
			Stability:           handler.StabilityDevelopment,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceDerivedMetric.Scope(coretypes.VerbRead)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceDerivedMetric,
			Verb:     coretypes.VerbRead,
			Category: coretypes.ActionCategoryDataAccess,
			ID:       coretypes.PathParam("id"),
			Selector: coretypes.IDSelector,
		}),
	)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/derived_metrics/{id}", handler.New(
		provider.authzMiddleware.CheckResources(provider.derivedMetricHandler.Delete, authtypes.SigNozAdminRoleName),
		handler.OpenAPIDef{
			ID:                  "DeleteDerivedMetric",
			Tags:                []string{"derivedmetrics"},
			Summary:             "Delete derived metric",
			Description:         "Stops the metric. The definition stays, marked deleted, so its name cannot be reused.",
			Request:             nil,
			RequestContentType:  "",
			Response:            nil,
			ResponseContentType: "",
			SuccessStatusCode:   http.StatusNoContent,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusNotFound, http.StatusNotImplemented, http.StatusUnavailableForLegalReasons},
			Deprecated:          false,
			Stability:           handler.StabilityDevelopment,
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceDerivedMetric.Scope(coretypes.VerbDelete)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceDerivedMetric,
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
