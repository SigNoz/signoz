import { KnownAssistantSurfaceDTO as Surface } from '@signozhq/noz-client';
import ROUTES from 'constants/routes';
import { AlertListSubTabs, AlertListTabs } from 'pages/AlertList/types';

import type { RouteKey, UrlSurfaceRouteKey } from './types';

// Backend limits (app/schemas/context.py); one over cuts the page. TODO(tewarig): import from noz-client, SigNoz/nerve-pod#746.
export const MAX_PATHS = 4;
export const MAX_PATH_NODES = 6;
export const MAX_VIEW_PATH = 6;
export const MAX_DATA_VIEWS = 8;
export const MAX_SELECTIONS = 4;
export const MAX_VARIABLES = 32;
export const MAX_SETTINGS = 16;
export const MAX_VALUE_LIST = 32;
export const MAX_VARIABLE_TEXT = 1024;
export const MAX_SETTING_TEXT = 256;
export const MAX_NAME_TEXT = 1024;
export const MAX_FILTER_TEXT = 8192;
export const MAX_SAVED_VIEW_ID = 256;
export const MAX_KEY_TEXT = 64;
export const KEY_PATTERN = /^[a-z][a-z0-9_]*$/;

// Maps, not objects: a `?tab=constructor` must not resolve to Object.prototype.
export const ALERT_TAB_SURFACES = new Map<string | null, Surface>([
	[AlertListTabs.TRIGGERED_ALERTS, Surface.alerttriggered],
	[AlertListTabs.CHANNELS, Surface.alertchannellist],
	[AlertListTabs.ROUTING_POLICIES, Surface.alertrouting],
	[AlertListTabs.PLANNED_DOWNTIME, Surface.alertdowntime],
]);

export const ALERT_SUB_TAB_SURFACES = new Map<string | null, Surface>([
	[AlertListSubTabs.ROUTING_POLICIES, Surface.alertrouting],
	[AlertListSubTabs.PLANNED_DOWNTIME, Surface.alertdowntime],
]);

export const SETTINGS_SURFACES: [string, Surface | null][] = [
	[ROUTES.SETTINGS, Surface.settingsworkspace],
	[ROUTES.MY_SETTINGS, Surface.settingsaccount],
	[ROUTES.ORG_SETTINGS, Surface.settingssso],
	[ROUTES.INGESTION_SETTINGS, Surface.settingsingestion],
	[ROUTES.BILLING, Surface.settingsbilling],
	[ROUTES.MEMBERS_SETTINGS, Surface.settingsmembers],
	[ROUTES.ROLES_SETTINGS, Surface.settingsroles],
	[ROUTES.ROLE_CREATE, Surface.settingsroles],
	[ROUTES.ROLE_DETAILS, Surface.settingsroles],
	[ROUTES.ROLE_EDIT, Surface.settingsroles],
	[ROUTES.SERVICE_ACCOUNTS_SETTINGS, Surface.settingsservice_accounts],
	[ROUTES.SHORTCUTS, Surface.settingsshortcuts],
	[ROUTES.MCP_SERVER, Surface.settingsmcp_server],
	// TODO(tewarig): no backend surface yet, SigNoz/nerve-pod#747.
	[ROUTES.AI_CONNECTORS, null],
];

/** Route table keys outside `URL_SURFACES`; `null` sends no page. Partial: `ROUTES` has non-table paths, a test checks coverage. */
export const ROUTE_SURFACES: Partial<
	Record<Exclude<RouteKey, UrlSurfaceRouteKey>, Surface | null>
> = {
	HOME: Surface.homeoverview,
	APPLICATION: Surface.servicelist,
	SERVICE_METRICS: Surface.servicedetail,
	SERVICE_TOP_LEVEL_OPERATIONS: Surface.servicedetail,
	SERVICE_MAP: Surface.servicemap,
	ALL_DASHBOARD: Surface.dashboardlist,
	DASHBOARD: Surface.dashboarddetail,
	DASHBOARD_PANEL_EDITOR: Surface.dashboardpaneleditor,
	ALERT_OVERVIEW: Surface.alertruledetail,
	ALERT_HISTORY: Surface.alertruledetail,
	EDIT_ALERTS: Surface.alertruledetail,
	ALERTS_NEW: Surface.alertruleeditor,
	CHANNELS_NEW: Surface.alertchanneleditor,
	CHANNELS_EDIT: Surface.alertchanneleditor,
	LOGS_PIPELINES: Surface.logpipeline,
	// TODO(tewarig): no backend surface yet, SigNoz/nerve-pod#747.
	LOGS_INDEX_FIELDS: null,
	// TODO(tewarig): no backend surface yet, SigNoz/nerve-pod#747.
	AUDIT_LOGS: null,
	TRACES_EXPLORER: Surface.traceexplorer,
	TRACE_DETAIL: Surface.tracedetail,
	TRACES_FUNNELS: Surface.tracefunnellist,
	TRACES_FUNNELS_DETAIL: Surface.tracefunneldetail,
	METRICS_EXPLORER: Surface.metricsummary,
	METRICS_EXPLORER_EXPLORER: Surface.metricexplorer,
	METRICS_EXPLORER_VOLUME_CONTROL: Surface.metricvolume_control,
	ALL_ERROR: Surface.exceptionlist,
	ERROR_DETAIL: Surface.exceptiondetail,
	API_MONITORING: Surface.api_monitoringexplorer,
	MESSAGING_QUEUES_OVERVIEW: Surface.messagingoverview,
	MESSAGING_QUEUES_KAFKA: Surface.messagingkafka,
	MESSAGING_QUEUES_KAFKA_DETAIL: Surface.messagingkafkadetail,
	MESSAGING_QUEUES_CELERY_TASK: Surface.messagingcelery,
	METER: Surface.meteroverview,
	METER_EXPLORER: Surface.meterexplorer,
	USAGE_EXPLORER: Surface.usageexplorer,
	INTEGRATIONS: Surface.integrationcatalog,
	INTEGRATIONS_DETAIL: Surface.integrationdetail,
	AI_OBSERVABILITY_OVERVIEW: Surface.ai_observabilityoverview,
	AI_OBSERVABILITY_EXPLORER: Surface.ai_observabilityexplorer,
	AI_OBSERVABILITY_CONFIGURATION: Surface.ai_observabilitymodel_pricing,
	AI_OBSERVABILITY_ATTRIBUTE_MAPPING: Surface.ai_observabilityattribute_mapping,
	ONBOARDING: Surface.onboardingorganization,
	GET_STARTED_WITH_CLOUD: Surface.onboardingdata_source,
	SUPPORT: Surface.supportoverview,
	LIST_LICENSES: Surface.licenseapply,
	AI_ASSISTANT: null,
	PUBLIC_DASHBOARD: null,
	VERSION: null,
	SIGN_UP: null,
	LOGIN: null,
	FORGOT_PASSWORD: null,
	OAUTH_CONSENT: null,
	PASSWORD_RESET: null,
	UN_AUTHORIZED: null,
	SOMETHING_WENT_WRONG: null,
	WORKSPACE_LOCKED: null,
	WORKSPACE_SUSPENDED: null,
	WORKSPACE_ACCESS_RESTRICTED: null,
};
