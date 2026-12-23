package signozapiserver

import (
	"context"
	"net/http"

	"github.com/SigNoz/signoz/pkg/alertmanager"
	"github.com/SigNoz/signoz/pkg/apiserver"
	"github.com/SigNoz/signoz/pkg/auditor"
	"github.com/SigNoz/signoz/pkg/authz"
	"github.com/SigNoz/signoz/pkg/factory"
	"github.com/SigNoz/signoz/pkg/flagger"
	"github.com/SigNoz/signoz/pkg/gateway"
	"github.com/SigNoz/signoz/pkg/global"
	"github.com/SigNoz/signoz/pkg/http/handler"
	"github.com/SigNoz/signoz/pkg/http/middleware"
	httpserver "github.com/SigNoz/signoz/pkg/http/server"
	"github.com/SigNoz/signoz/pkg/identn"
	"github.com/SigNoz/signoz/pkg/licensing"
	"github.com/SigNoz/signoz/pkg/modules/aiobservability"
	"github.com/SigNoz/signoz/pkg/modules/authclient"
	"github.com/SigNoz/signoz/pkg/modules/authdomain"
	"github.com/SigNoz/signoz/pkg/modules/changes"
	"github.com/SigNoz/signoz/pkg/modules/cloudintegration"
	"github.com/SigNoz/signoz/pkg/modules/dashboard"
	"github.com/SigNoz/signoz/pkg/modules/fields"
	"github.com/SigNoz/signoz/pkg/modules/inframonitoring"
	"github.com/SigNoz/signoz/pkg/modules/llmpricingrule"
	"github.com/SigNoz/signoz/pkg/modules/logspipeline"
	"github.com/SigNoz/signoz/pkg/modules/metricreductionrule"
	"github.com/SigNoz/signoz/pkg/modules/metricsexplorer"
	"github.com/SigNoz/signoz/pkg/modules/organization"
	"github.com/SigNoz/signoz/pkg/modules/overlays"
	"github.com/SigNoz/signoz/pkg/modules/preference"
	"github.com/SigNoz/signoz/pkg/modules/promote"
	"github.com/SigNoz/signoz/pkg/modules/quickfilter"
	"github.com/SigNoz/signoz/pkg/modules/rawdataexport"
	"github.com/SigNoz/signoz/pkg/modules/rulestatehistory"
	"github.com/SigNoz/signoz/pkg/modules/savedview"
	"github.com/SigNoz/signoz/pkg/modules/serviceaccount"
	"github.com/SigNoz/signoz/pkg/modules/session"
	"github.com/SigNoz/signoz/pkg/modules/spanmapper"
	"github.com/SigNoz/signoz/pkg/modules/tracedetail"
	"github.com/SigNoz/signoz/pkg/modules/user"
	"github.com/SigNoz/signoz/pkg/prometheus"
	"github.com/SigNoz/signoz/pkg/querier"
	"github.com/SigNoz/signoz/pkg/ruler"
	"github.com/SigNoz/signoz/pkg/sharder"
	"github.com/SigNoz/signoz/pkg/statsreporter"
	"github.com/SigNoz/signoz/pkg/subscription"
	"github.com/SigNoz/signoz/pkg/types"
	"github.com/SigNoz/signoz/pkg/types/authtypes"
	"github.com/SigNoz/signoz/pkg/web"
	"github.com/SigNoz/signoz/pkg/zeus"
	"github.com/gorilla/mux"
)

type provider struct {
	globalConfig               global.Config
	web                        web.Web
	router                     *mux.Router
	httpServer                 *httpserver.Server
	healthyC                   chan struct{}
	authzMiddleware            *middleware.AuthZ
	gate                       *middleware.Gate
	authzService               authz.AuthZ
	orgHandler                 organization.Handler
	userHandler                user.Handler
	sessionHandler             session.Handler
	authDomainHandler          authdomain.Handler
	authDomainModule           authdomain.Module
	authClientHandler          authclient.Handler
	preferenceHandler          preference.Handler
	globalHandler              global.Handler
	promoteHandler             promote.Handler
	flaggerHandler             flagger.Handler
	dashboardModule            dashboard.Module
	dashboardHandler           dashboard.Handler
	metricsExplorerHandler     metricsexplorer.Handler
	metricReductionRuleHandler metricreductionrule.Handler
	infraMonitoringHandler     inframonitoring.Handler
	gatewayHandler             gateway.Handler
	gatewayService             gateway.Gateway
	fieldsHandler              fields.Handler
	aiObservabilityHandler     aiobservability.Handler
	changesHandler             changes.Handler
	overlaysHandler            overlays.Handler
	authzHandler               authz.Handler
	rawDataExportHandler       rawdataexport.Handler
	zeusHandler                zeus.Handler
	licensingHandler           licensing.Handler
	subscriptionHandler        subscription.Handler
	querierHandler             querier.Handler
	serviceAccountHandler      serviceaccount.Handler
	serviceAccountGetter       serviceaccount.Getter
	userGetter                 user.Getter
	factoryHandler             factory.Handler
	cloudIntegrationHandler    cloudintegration.Handler
	ruleStateHistoryHandler    rulestatehistory.Handler
	spanMapperHandler          spanmapper.Handler
	alertmanagerHandler        alertmanager.Handler
	alertmanagerService        alertmanager.Alertmanager
	prometheusHandler          prometheus.Handler
	traceDetailHandler         tracedetail.Handler
	rulerHandler               ruler.Handler
	rulerService               ruler.Ruler
	llmPricingRuleHandler      llmpricingrule.Handler
	statsHandler               statsreporter.Handler
	savedViewHandler           savedview.Handler
	logPipelineHandler         logspipeline.Handler
	quickFilterModule          quickfilter.Module
	quickFilterHandler         quickfilter.Handler
}

func NewFactory(
	orgGetter organization.Getter,
	authzService authz.AuthZ,
	orgHandler organization.Handler,
	userHandler user.Handler,
	sessionHandler session.Handler,
	authDomainHandler authdomain.Handler,
	authDomainModule authdomain.Module,
	authClientHandler authclient.Handler,
	preferenceHandler preference.Handler,
	globalHandler global.Handler,
	promoteHandler promote.Handler,
	flagger flagger.Flagger,
	flaggerHandler flagger.Handler,
	dashboardModule dashboard.Module,
	dashboardHandler dashboard.Handler,
	metricsExplorerHandler metricsexplorer.Handler,
	metricReductionRuleHandler metricreductionrule.Handler,
	infraMonitoringHandler inframonitoring.Handler,
	gatewayHandler gateway.Handler,
	gatewayService gateway.Gateway,
	fieldsHandler fields.Handler,
	aiObservabilityHandler aiobservability.Handler,
	changesHandler changes.Handler,
	overlaysHandler overlays.Handler,
	authzHandler authz.Handler,
	rawDataExportHandler rawdataexport.Handler,
	zeusHandler zeus.Handler,
	licensingHandler licensing.Handler,
	subscriptionHandler subscription.Handler,
	querierHandler querier.Handler,
	serviceAccountHandler serviceaccount.Handler,
	serviceAccountGetter serviceaccount.Getter,
	userGetter user.Getter,
	factoryHandler factory.Handler,
	cloudIntegrationHandler cloudintegration.Handler,
	ruleStateHistoryHandler rulestatehistory.Handler,
	spanMapperHandler spanmapper.Handler,
	alertmanagerHandler alertmanager.Handler,
	alertmanagerService alertmanager.Alertmanager,
	prometheusHandler prometheus.Handler,
	llmPricingRuleHandler llmpricingrule.Handler,
	traceDetailHandler tracedetail.Handler,
	rulerHandler ruler.Handler,
	rulerService ruler.Ruler,
	statsHandler statsreporter.Handler,
	savedViewHandler savedview.Handler,
	logPipelineHandler logspipeline.Handler,
	globalConfig global.Config,
	identNResolver identn.IdentNResolver,
	sharder sharder.Sharder,
	auditor auditor.Auditor,
	web web.Web,
	quickFilterModule quickfilter.Module,
	quickFilterHandler quickfilter.Handler,
) factory.ProviderFactory[apiserver.APIServer, apiserver.Config] {
	return factory.NewProviderFactory(factory.MustNewName("signoz"), func(ctx context.Context, providerSettings factory.ProviderSettings, config apiserver.Config) (apiserver.APIServer, error) {
		return newProvider(
			ctx,
			providerSettings,
			config,
			orgGetter,
			authzService,
			orgHandler,
			userHandler,
			sessionHandler,
			authDomainHandler,
			authDomainModule,
			authClientHandler,
			preferenceHandler,
			globalHandler,
			promoteHandler,
			flagger,
			flaggerHandler,
			dashboardModule,
			dashboardHandler,
			metricsExplorerHandler,
			metricReductionRuleHandler,
			infraMonitoringHandler,
			gatewayHandler,
			gatewayService,
			fieldsHandler,
			aiObservabilityHandler,
			changesHandler,
			overlaysHandler,
			authzHandler,
			rawDataExportHandler,
			zeusHandler,
			licensingHandler,
			subscriptionHandler,
			querierHandler,
			serviceAccountHandler,
			serviceAccountGetter,
			userGetter,
			factoryHandler,
			cloudIntegrationHandler,
			ruleStateHistoryHandler,
			spanMapperHandler,
			alertmanagerHandler,
			alertmanagerService,
			prometheusHandler,
			llmPricingRuleHandler,
			traceDetailHandler,
			rulerHandler,
			rulerService,
			statsHandler,
			savedViewHandler,
			logPipelineHandler,
			globalConfig,
			identNResolver,
			sharder,
			auditor,
			web,
			quickFilterModule,
			quickFilterHandler,
		)
	})
}

func newProvider(
	_ context.Context,
	providerSettings factory.ProviderSettings,
	config apiserver.Config,
	orgGetter organization.Getter,
	authzService authz.AuthZ,
	orgHandler organization.Handler,
	userHandler user.Handler,
	sessionHandler session.Handler,
	authDomainHandler authdomain.Handler,
	authDomainModule authdomain.Module,
	authClientHandler authclient.Handler,
	preferenceHandler preference.Handler,
	globalHandler global.Handler,
	promoteHandler promote.Handler,
	flagger flagger.Flagger,
	flaggerHandler flagger.Handler,
	dashboardModule dashboard.Module,
	dashboardHandler dashboard.Handler,
	metricsExplorerHandler metricsexplorer.Handler,
	metricReductionRuleHandler metricreductionrule.Handler,
	infraMonitoringHandler inframonitoring.Handler,
	gatewayHandler gateway.Handler,
	gatewayService gateway.Gateway,
	fieldsHandler fields.Handler,
	aiObservabilityHandler aiobservability.Handler,
	changesHandler changes.Handler,
	overlaysHandler overlays.Handler,
	authzHandler authz.Handler,
	rawDataExportHandler rawdataexport.Handler,
	zeusHandler zeus.Handler,
	licensingHandler licensing.Handler,
	subscriptionHandler subscription.Handler,
	querierHandler querier.Handler,
	serviceAccountHandler serviceaccount.Handler,
	serviceAccountGetter serviceaccount.Getter,
	userGetter user.Getter,
	factoryHandler factory.Handler,
	cloudIntegrationHandler cloudintegration.Handler,
	ruleStateHistoryHandler rulestatehistory.Handler,
	spanMapperHandler spanmapper.Handler,
	alertmanagerHandler alertmanager.Handler,
	alertmanagerService alertmanager.Alertmanager,
	prometheusHandler prometheus.Handler,
	llmPricingRuleHandler llmpricingrule.Handler,
	traceDetailHandler tracedetail.Handler,
	rulerHandler ruler.Handler,
	rulerService ruler.Ruler,
	statsHandler statsreporter.Handler,
	savedViewHandler savedview.Handler,
	logPipelineHandler logspipeline.Handler,
	globalConfig global.Config,
	identNResolver identn.IdentNResolver,
	sharder sharder.Sharder,
	auditor auditor.Auditor,
	web web.Web,
	quickFilterModule quickfilter.Module,
	quickFilterHandler quickfilter.Handler,
) (apiserver.APIServer, error) {
	settings := factory.NewScopedProviderSettings(providerSettings, "github.com/SigNoz/signoz/pkg/apiserver/signozapiserver")
	router := mux.NewRouter().UseEncodedPath()

	provider := &provider{
		globalConfig:               globalConfig,
		web:                        web,
		router:                     router,
		healthyC:                   make(chan struct{}),
		orgHandler:                 orgHandler,
		userHandler:                userHandler,
		authzService:               authzService,
		sessionHandler:             sessionHandler,
		authDomainHandler:          authDomainHandler,
		authDomainModule:           authDomainModule,
		authClientHandler:          authClientHandler,
		preferenceHandler:          preferenceHandler,
		globalHandler:              globalHandler,
		promoteHandler:             promoteHandler,
		flaggerHandler:             flaggerHandler,
		dashboardModule:            dashboardModule,
		dashboardHandler:           dashboardHandler,
		metricsExplorerHandler:     metricsExplorerHandler,
		metricReductionRuleHandler: metricReductionRuleHandler,
		infraMonitoringHandler:     infraMonitoringHandler,
		gatewayHandler:             gatewayHandler,
		gatewayService:             gatewayService,
		fieldsHandler:              fieldsHandler,
		aiObservabilityHandler:     aiObservabilityHandler,
		changesHandler:             changesHandler,
		overlaysHandler:            overlaysHandler,
		authzHandler:               authzHandler,
		rawDataExportHandler:       rawDataExportHandler,
		zeusHandler:                zeusHandler,
		licensingHandler:           licensingHandler,
		subscriptionHandler:        subscriptionHandler,
		querierHandler:             querierHandler,
		serviceAccountHandler:      serviceAccountHandler,
		serviceAccountGetter:       serviceAccountGetter,
		userGetter:                 userGetter,
		factoryHandler:             factoryHandler,
		cloudIntegrationHandler:    cloudIntegrationHandler,
		ruleStateHistoryHandler:    ruleStateHistoryHandler,
		spanMapperHandler:          spanMapperHandler,
		alertmanagerHandler:        alertmanagerHandler,
		alertmanagerService:        alertmanagerService,
		prometheusHandler:          prometheusHandler,
		traceDetailHandler:         traceDetailHandler,
		rulerHandler:               rulerHandler,
		rulerService:               rulerService,
		llmPricingRuleHandler:      llmPricingRuleHandler,
		statsHandler:               statsHandler,
		savedViewHandler:           savedViewHandler,
		logPipelineHandler:         logPipelineHandler,
		quickFilterModule:          quickFilterModule,
		quickFilterHandler:         quickFilterHandler,
	}

	provider.authzMiddleware = middleware.NewAuthZ(settings.Logger(), orgGetter, authzService)
	provider.gate = middleware.NewGate(flagger)

	router.Use(middleware.NewRecovery(settings.Logger()).Wrap)
	router.Use(middleware.NewOtel("apiserver", providerSettings.MeterProvider, providerSettings.TracerProvider).Wrap)
	router.Use(middleware.NewIdentN(identNResolver, sharder, settings.Logger()).Wrap)
	router.Use(middleware.NewTimeout(settings.Logger(),
		config.Timeout.ExcludedRoutes,
		config.Timeout.Default,
		config.Timeout.Max,
	).Wrap)
	router.Use(middleware.NewResource(settings.Logger()).Wrap)
	router.Use(middleware.NewAudit(settings.Logger(), config.Logging.ExcludedRoutes, auditor).Wrap)
	router.Use(middleware.NewComment().Wrap)

	if err := provider.AddToRouter(router); err != nil {
		return nil, err
	}

	httpHandler := middleware.NewCors().Wrap(router)
	httpHandler = middleware.NewCompress().Wrap(httpHandler)

	routePrefix := globalConfig.ExternalPath()
	if routePrefix != "" {
		unprefixed := httpHandler
		prefixed := http.StripPrefix(routePrefix, httpHandler)
		httpHandler = http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
			switch req.URL.Path {
			case "/api/v1/health", "/api/v2/healthz", "/api/v2/readyz", "/api/v2/livez":
				router.ServeHTTP(w, req)
				return
			case oauthServerMetadataPath + routePrefix:
				unprefixed.ServeHTTP(w, req)
				return
			}

			prefixed.ServeHTTP(w, req)
		})
	}

	httpServer, err := httpserver.New(settings.Logger(), config.Config, httpHandler)
	if err != nil {
		return nil, err
	}
	provider.httpServer = httpServer

	return provider, nil
}

func (provider *provider) Start(ctx context.Context) error {
	// Mount the web routes last so the catch-all prefix does not shadow API
	// routes registered on the router after construction.
	if err := provider.web.AddToRouter(provider.router); err != nil {
		return err
	}

	close(provider.healthyC)

	return provider.httpServer.Start(ctx)
}

func (provider *provider) Stop(ctx context.Context) error {
	return provider.httpServer.Stop(ctx)
}

func (provider *provider) Healthy() <-chan struct{} {
	return provider.healthyC
}

func (provider *provider) Router() *mux.Router {
	return provider.router
}

func (provider *provider) AddToRouter(router *mux.Router) error {
	if err := provider.addOrgRoutes(router); err != nil {
		return err
	}

	if err := provider.addSessionRoutes(router); err != nil {
		return err
	}

	if err := provider.addAuthDomainRoutes(router); err != nil {
		return err
	}

	if err := provider.addAuthClientRoutes(router); err != nil {
		return err
	}

	if err := provider.addOAuthRoutes(router); err != nil {
		return err
	}

	if err := provider.addPreferenceRoutes(router); err != nil {
		return err
	}

	if err := provider.addUserRoutes(router); err != nil {
		return err
	}

	if err := provider.addGlobalRoutes(router); err != nil {
		return err
	}

	if err := provider.addPromoteRoutes(router); err != nil {
		return err
	}

	if err := provider.addFlaggerRoutes(router); err != nil {
		return err
	}

	if err := provider.addDashboardRoutes(router); err != nil {
		return err
	}

	if err := provider.addMetricsExplorerRoutes(router); err != nil {
		return err
	}

	if err := provider.addMetricReductionRuleRoutes(router); err != nil {
		return err
	}

	if err := provider.addInfraMonitoringRoutes(router); err != nil {
		return err
	}

	if err := provider.addGatewayRoutes(router); err != nil {
		return err
	}

	if err := provider.addRoleRoutes(router); err != nil {
		return err
	}

	if err := provider.addAuthzRoutes(router); err != nil {
		return err
	}

	if err := provider.addFieldsRoutes(router); err != nil {
		return err
	}

	if err := provider.addAIObservabilityRoutes(router); err != nil {
		return err
	}

	if err := provider.addChangesRoutes(router); err != nil {
		return err
	}

	if err := provider.addOverlaysRoutes(router); err != nil {
		return err
	}

	if err := provider.addRawDataExportRoutes(router); err != nil {
		return err
	}

	if err := provider.addLicensingRoutes(router); err != nil {
		return err
	}

	if err := provider.addZeusRoutes(router); err != nil {
		return err
	}

	if err := provider.addSubscriptionRoutes(router); err != nil {
		return err
	}

	if err := provider.addQuerierRoutes(router); err != nil {
		return err
	}

	if err := provider.addPrometheusRoutes(router); err != nil {
		return err
	}

	if err := provider.addServiceAccountRoutes(router); err != nil {
		return err
	}

	if err := provider.addRegistryRoutes(router); err != nil {
		return err
	}

	if err := provider.addCloudIntegrationRoutes(router); err != nil {
		return err
	}

	if err := provider.addRuleStateHistoryRoutes(router); err != nil {
		return err
	}

	if err := provider.addSpanMapperRoutes(router); err != nil {
		return err
	}

	if err := provider.addAlertmanagerRoutes(router); err != nil {
		return err
	}

	if err := provider.addLLMPricingRuleRoutes(router); err != nil {
		return err
	}

	if err := provider.addTraceDetailRoutes(router); err != nil {
		return err
	}

	if err := provider.addRulerRoutes(router); err != nil {
		return err
	}

	if err := provider.addStatsReporterRoutes(router); err != nil {
		return err
	}

	if err := provider.addSavedViewRoutes(router); err != nil {
		return err
	}

	if err := provider.addLogPipelineRoutes(router); err != nil {
		return err
	}

	if err := provider.addQuickFilterRoutes(router); err != nil {
		return err
	}

	return nil
}

func newSecuritySchemes(role types.Role) []handler.OpenAPISecurityScheme {
	return newScopedSecuritySchemes([]string{role.String()})
}

func newAnonymousSecuritySchemes(scopes []string) []handler.OpenAPISecurityScheme {
	return []handler.OpenAPISecurityScheme{
		{Name: authtypes.IdentNProviderAnonymous.StringValue(), Scopes: scopes},
	}
}

func newScopedSecuritySchemes(scopes []string) []handler.OpenAPISecurityScheme {
	return []handler.OpenAPISecurityScheme{
		{Name: authtypes.IdentNProviderAPIKey.StringValue(), Scopes: scopes},
		{Name: authtypes.IdentNProviderTokenizer.StringValue(), Scopes: scopes},
	}
}
