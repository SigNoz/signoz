package signozapiserver

import (
	"net/http"

	"github.com/SigNoz/signoz/pkg/http/handler"
	"github.com/SigNoz/signoz/pkg/querybuilder"
	"github.com/SigNoz/signoz/pkg/ruler"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/types/coretypes"
	"github.com/SigNoz/signoz/pkg/types/rulestatehistorytypes"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/gorilla/mux"
)

func (provider *provider) addRuleStateHistoryRoutes(router *mux.Router) error {

	if err := router.Handle("/api/v2/rules/{id}/history/stats", handler.New(
		provider.authzMiddleware.CheckResources(provider.ruleStateHistoryHandler.GetRuleHistoryStats, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "GetRuleHistoryStats",
			Tags:                []string{"rules"},
			Summary:             "Get rule history stats",
			Description:         "Returns trigger and resolution statistics for a rule in the selected time range.",
			RequestQuery:        new(rulestatehistorytypes.PostableRuleStateHistoryBaseQuery),
			Response:            new(rulestatehistorytypes.GettableRuleStateHistoryStats),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusUnauthorized, http.StatusInternalServerError},
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceRule.Scope(coretypes.VerbRead)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceRule,
			Verb:     coretypes.VerbRead,
			Category: coretypes.ActionCategoryDataAccess,
			ID:       coretypes.PathParam("id"),
			Selector: coretypes.IDSelector,
		}),
	)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/rules/{id}/history/timeline", handler.New(
		provider.authzMiddleware.CheckResources(provider.ruleStateHistoryHandler.GetRuleHistoryTimeline, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "GetRuleHistoryTimeline",
			Tags:                []string{"rules"},
			Summary:             "Get rule history timeline",
			Description:         "Returns paginated timeline entries for rule state transitions.",
			RequestQuery:        new(rulestatehistorytypes.PostableRuleStateHistoryTimelineQuery),
			Response:            new(rulestatehistorytypes.GettableRuleStateTimeline),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusUnauthorized, http.StatusNotFound, http.StatusInternalServerError},
			SecuritySchemes:     newScopedSecuritySchemes(append([]string{coretypes.ResourceMetaResourceRule.Scope(coretypes.VerbRead)}, telemetryReadScopes()...)),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceRule,
			Verb:     coretypes.VerbRead,
			Category: coretypes.ActionCategoryDataAccess,
			ID:       coretypes.PathParam("id"),
			Selector: coretypes.IDSelector,
		}, handler.TelemetryResourceDef{
			Verb:      coretypes.VerbRead,
			Category:  coretypes.ActionCategoryDataAccess,
			Selector:  querybuilder.TelemetrySelector,
			Resources: ruler.NewRuleQueryTelemetryResources(provider.rulerService),
		}),
	)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/rules/{id}/alerts/{fingerprint}", handler.New(
		provider.authzMiddleware.CheckResources(provider.ruleStateHistoryHandler.GetRuleAlert, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "GetRuleAlert",
			Tags:                []string{"rules"},
			Summary:             "Get rule alert",
			Description:         "Returns one firing of an alert of the rule: the one in progress at firedAt, with its state changes, the window the rule queried when it fired and its related explorer link.",
			RequestQuery:        new(rulestatehistorytypes.PostableRuleAlertQuery),
			Response:            new(rulestatehistorytypes.GettableRuleAlert),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusUnauthorized, http.StatusNotFound, http.StatusInternalServerError},
			SecuritySchemes:     newScopedSecuritySchemes(append([]string{coretypes.ResourceMetaResourceRule.Scope(coretypes.VerbRead)}, telemetryReadScopes()...)),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceRule,
			Verb:     coretypes.VerbRead,
			Category: coretypes.ActionCategoryDataAccess,
			ID:       coretypes.PathParam("id"),
			Selector: coretypes.IDSelector,
		}, handler.TelemetryResourceDef{
			Verb:      coretypes.VerbRead,
			Category:  coretypes.ActionCategoryDataAccess,
			Selector:  querybuilder.TelemetrySelector,
			Resources: ruler.NewRuleQueryTelemetryResources(provider.rulerService),
		}),
	)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/rules/{id}/history/top_contributors", handler.New(
		provider.authzMiddleware.CheckResources(provider.ruleStateHistoryHandler.GetRuleHistoryContributors, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "GetRuleHistoryTopContributors",
			Tags:                []string{"rules"},
			Summary:             "Get top contributors to rule firing",
			Description:         "Returns top label combinations contributing to rule firing in the selected time range.",
			RequestQuery:        new(rulestatehistorytypes.PostableRuleStateHistoryBaseQuery),
			Response:            new([]rulestatehistorytypes.GettableRuleStateHistoryContributor),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusUnauthorized, http.StatusNotFound, http.StatusInternalServerError},
			SecuritySchemes:     newScopedSecuritySchemes(append([]string{coretypes.ResourceMetaResourceRule.Scope(coretypes.VerbRead)}, telemetryReadScopes()...)),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceRule,
			Verb:     coretypes.VerbRead,
			Category: coretypes.ActionCategoryDataAccess,
			ID:       coretypes.PathParam("id"),
			Selector: coretypes.IDSelector,
		}, handler.TelemetryResourceDef{
			Verb:      coretypes.VerbRead,
			Category:  coretypes.ActionCategoryDataAccess,
			Selector:  querybuilder.TelemetrySelector,
			Resources: ruler.NewRuleQueryTelemetryResources(provider.rulerService),
		}),
	)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/rules/{id}/history/filter_keys", handler.New(
		provider.authzMiddleware.CheckResources(provider.ruleStateHistoryHandler.GetRuleHistoryFilterKeys, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "GetRuleHistoryFilterKeys",
			Tags:                []string{"rules"},
			Summary:             "Get rule history filter keys",
			Description:         "Returns distinct label keys from rule history entries for the selected range.",
			RequestQuery:        new(telemetrytypes.PostableFieldKeysParams),
			Response:            new(telemetrytypes.GettableFieldKeys),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusUnauthorized, http.StatusNotFound, http.StatusInternalServerError},
			SecuritySchemes:     newScopedSecuritySchemes(append([]string{coretypes.ResourceMetaResourceRule.Scope(coretypes.VerbRead)}, buildFieldScopes(coretypes.VerbList)...)),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceRule,
			Verb:     coretypes.VerbRead,
			Category: coretypes.ActionCategoryDataAccess,
			ID:       coretypes.PathParam("id"),
			Selector: coretypes.IDSelector,
		}, handler.TelemetryResourceDef{
			Verb:      coretypes.VerbList,
			Category:  coretypes.ActionCategoryDataAccess,
			Selector:  coretypes.WildcardSelector,
			Resources: ruler.NewRuleQueryFieldResources(provider.rulerService),
		}),
	)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/rules/{id}/history/filter_values", handler.New(
		provider.authzMiddleware.CheckResources(provider.ruleStateHistoryHandler.GetRuleHistoryFilterValues, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "GetRuleHistoryFilterValues",
			Tags:                []string{"rules"},
			Summary:             "Get rule history filter values",
			Description:         "Returns distinct label values for a given key from rule history entries.",
			RequestQuery:        new(telemetrytypes.PostableFieldValueParams),
			Response:            new(telemetrytypes.GettableFieldValues),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusUnauthorized, http.StatusNotFound, http.StatusInternalServerError},
			SecuritySchemes:     newScopedSecuritySchemes(append([]string{coretypes.ResourceMetaResourceRule.Scope(coretypes.VerbRead)}, buildFieldScopes(coretypes.VerbRead)...)),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceRule,
			Verb:     coretypes.VerbRead,
			Category: coretypes.ActionCategoryDataAccess,
			ID:       coretypes.PathParam("id"),
			Selector: coretypes.IDSelector,
		}, handler.TelemetryResourceDef{
			Verb:      coretypes.VerbRead,
			Category:  coretypes.ActionCategoryDataAccess,
			Selector:  coretypes.WildcardSelector,
			Resources: ruler.NewRuleQueryFieldResources(provider.rulerService),
		}),
	)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	if err := router.Handle("/api/v2/rules/{id}/history/overall_status", handler.New(
		provider.authzMiddleware.CheckResources(provider.ruleStateHistoryHandler.GetRuleHistoryOverallStatus, authtypes.SigNozAdminRoleName, authtypes.SigNozEditorRoleName, authtypes.SigNozViewerRoleName),
		handler.OpenAPIDef{
			ID:                  "GetRuleHistoryOverallStatus",
			Tags:                []string{"rules"},
			Summary:             "Get rule overall status timeline",
			Description:         "Returns overall firing/inactive intervals for a rule in the selected time range.",
			RequestQuery:        new(rulestatehistorytypes.PostableRuleStateHistoryBaseQuery),
			Response:            new([]rulestatehistorytypes.GettableRuleStateWindow),
			ResponseContentType: "application/json",
			SuccessStatusCode:   http.StatusOK,
			ErrorStatusCodes:    []int{http.StatusBadRequest, http.StatusUnauthorized, http.StatusInternalServerError},
			SecuritySchemes:     newScopedSecuritySchemes([]string{coretypes.ResourceMetaResourceRule.Scope(coretypes.VerbRead)}),
		},
		handler.WithResourceDefs(handler.BasicResourceDef{
			Resource: coretypes.ResourceMetaResourceRule,
			Verb:     coretypes.VerbRead,
			Category: coretypes.ActionCategoryDataAccess,
			ID:       coretypes.PathParam("id"),
			Selector: coretypes.IDSelector,
		}),
	)).Methods(http.MethodGet).GetError(); err != nil {
		return err
	}

	return nil
}

func buildFieldScopes(verb coretypes.Verb) []string {
	return []string{
		coretypes.ResourceMetaResourceLogsField.Scope(verb),
		coretypes.ResourceMetaResourceTracesField.Scope(verb),
		coretypes.ResourceMetaResourceMetricsField.Scope(verb),
		coretypes.ResourceMetaResourceAuditLogsField.Scope(verb),
		coretypes.ResourceMetaResourceMeterMetricsField.Scope(verb),
	}
}
