import {
	BellDot,
	Bot,
	Building,
	CalendarClock,
	Cable,
	ChartLine,
	DraftingCompass,
	FileKey,
	FileLock,
	Gauge,
	Grid3X3,
	Key,
	Link2,
	ListFilter,
	LogIn,
	Logs,
	Receipt,
	Route,
	Shield,
	TowerControl,
	Unplug,
} from '@signozhq/icons';

import permissionsType from 'lib/authz/hooks/useAuthZ/permissions.type';
import {
	AuthZResource,
	AuthZVerb,
	OBJECT_SCOPED_VERBS,
	ObjectScopedVerb,
} from 'lib/authz/hooks/useAuthZ/types';
import { CoretypesTypeDTO } from 'api/generated/services/sigNoz.schemas';

/** Shared shape of the icon components exported by `@signozhq/icons`. */
type IconComponent = typeof Shield;

const OBJECT_SCOPED_VERB_SET = new Set<string>(OBJECT_SCOPED_VERBS);

export type SelectorType = 'input' | 'telemetryBuilder';

export interface ResourcePanelConfig {
	label: string;
	description: string;
	icon: IconComponent;
	selectorPlaceholder: string;
	docsAnchor: string;
	selectorType?: SelectorType;
	wildcardOnly?: boolean;
}

/**
 * Do not use CoretypesTypeDTO to represent this,
 * we want to add resource panel configs for only types we actually are using,
 * not all of them
 */
export const RESOURCE_PANELS: Record<AuthZResource, ResourcePanelConfig> = {
	dashboard: {
		label: 'Dashboards',
		description: 'Dashboards and their panels across the workspace.',
		icon: Grid3X3,
		selectorPlaceholder:
			'Type dashboard ID, separate multiple with comma or space',
		docsAnchor: 'dashboard',
	},
	'factor-api-key': {
		label: 'API Keys',
		description: 'Programmatic access tokens for the workspace.',
		icon: Key,
		selectorPlaceholder: 'Type API key ID, separate multiple with comma or space',
		docsAnchor: 'factor-api-key',
	},
	role: {
		label: 'Roles',
		description: 'Custom and managed roles and their assignments.',
		icon: Shield,
		selectorPlaceholder: 'Type role name, separate multiple with comma or space',
		docsAnchor: 'role',
	},
	serviceaccount: {
		label: 'Service Accounts',
		description: 'Non-human identities used by integrations.',
		icon: Bot,
		selectorPlaceholder:
			'Type service account ID, separate multiple with comma or space',
		docsAnchor: 'service-account',
	},
	license: {
		label: 'Licenses',
		description: 'Licenses of the workspace, including the license key.',
		icon: FileKey,
		selectorPlaceholder: 'Type license ID, separate multiple with comma or space',
		docsAnchor: 'license',
	},
	subscription: {
		label: 'Subscription',
		description: 'The workspace subscription, its usage and billing details.',
		icon: Receipt,
		selectorPlaceholder: 'Type * to cover the workspace subscription',
		docsAnchor: 'subscription',
	},
	'quick-filter': {
		label: 'Quick Filters',
		description: 'Quick filters shown in the logs, traces, and other explorers.',
		icon: ListFilter,
		selectorPlaceholder:
			'Type quick filter ID, separate multiple with comma or space',
		docsAnchor: 'quick-filter',
	},
	'saved-view': {
		label: 'Saved Views',
		description: 'Saved views in the logs, traces, metrics and meter explorers.',
		icon: TowerControl,
		selectorPlaceholder:
			'Type saved view ID, separate multiple with comma or space',
		docsAnchor: 'saved-view',
	},
	'notification-channel': {
		label: 'Notification Channels',
		description:
			'Destinations for alert notifications, such as Slack, PagerDuty, webhooks, etc.',
		icon: Cable,
		selectorPlaceholder:
			'Type notification channel ID, separate multiple with comma or space',
		docsAnchor: 'notification-channel',
	},
	'planned-maintenance': {
		label: 'Planned Downtime',
		description: 'Schedules that silence alert rules during maintenance windows.',
		icon: CalendarClock,
		selectorPlaceholder:
			'Type planned downtime ID, separate multiple with comma or space',
		docsAnchor: 'planned-maintenance',
	},
	rule: {
		label: 'Alert Rules',
		description:
			'Alert rules, the conditions they evaluate and the channels they notify.',
		icon: BellDot,
		selectorPlaceholder:
			'Type alert rule ID, separate multiple with comma or space',
		docsAnchor: 'rule',
	},
	'route-policy': {
		label: 'Routing Policies',
		description:
			'Policies that send alerts matching an expression to notification channels.',
		icon: Route,
		selectorPlaceholder:
			'Type routing policy ID, separate multiple with comma or space',
		docsAnchor: 'route-policy',
	},
	'audit-logs': {
		label: 'Audit Logs',
		description: 'Audit log events recorded across the workspace.',
		icon: FileLock,
		selectorPlaceholder:
			'Enter selector as <query-type>/<key>/<value> or <query-type>/* or use wizard...',
		docsAnchor: 'audit-logs',
		selectorType: 'telemetryBuilder',
	},
	logs: {
		label: 'Logs',
		description: 'Log data collected across the workspace.',
		icon: Logs,
		selectorPlaceholder:
			'Enter selector as <query-type>/<key>/<value> or <query-type>/* or use wizard...',
		docsAnchor: 'logs',
		selectorType: 'telemetryBuilder',
	},
	traces: {
		label: 'Traces',
		description: 'Distributed tracing data collected across the workspace.',
		icon: DraftingCompass,
		selectorPlaceholder:
			'Enter selector as <query-type>/<key>/<value> or <query-type>/* or use wizard...',
		docsAnchor: 'traces',
		selectorType: 'telemetryBuilder',
	},
	metrics: {
		label: 'Metrics',
		description: 'Metric data collected across the workspace.',
		icon: ChartLine,
		selectorPlaceholder:
			'Enter selector as <query-type>/<key>/<value> or <query-type>/* or use wizard...',
		docsAnchor: 'metrics',
		selectorType: 'telemetryBuilder',
	},
	'meter-metrics': {
		label: 'Meter Metrics',
		description: 'Usage metering data for the workspace.',
		icon: Gauge,
		selectorPlaceholder:
			'Enter selector as <query-type>/<key>/<value> or <query-type>/* or use wizard...',
		docsAnchor: 'meter-metrics',
		selectorType: 'telemetryBuilder',
	},
	user: {
		label: 'User',
		description: 'Users of the workspace, including their roles and permissions.',
		icon: Bot,
		selectorPlaceholder: 'Type user ID, separate multiple with comma or space',
		docsAnchor: 'user',
	},
	'factor-password': {
		label: 'Passwords',
		description: 'Passwords of the workspace users.',
		icon: Key,
		selectorPlaceholder:
			'Type password ID, separate multiple with comma or space',
		docsAnchor: 'factor-password',
	},
	'ingestion-key': {
		label: 'Ingestion Keys',
		description: 'Keys used to send telemetry to the workspace.',
		icon: Key,
		selectorPlaceholder:
			'Type ingestion key ID, separate multiple with comma or space',
		docsAnchor: 'ingestion-key',
	},
	'ingestion-limit': {
		label: 'Ingestion Limits',
		description: 'Daily and per-second limits set on ingestion keys.',
		icon: Gauge,
		selectorPlaceholder:
			'Type ingestion limit ID, separate multiple with comma or space',
		docsAnchor: 'ingestion-limit',
	},
	'auth-domain': {
		label: 'Auth Domains',
		description: 'SSO domains and the roles they grant at sign-in.',
		icon: LogIn,
		selectorPlaceholder:
			'Type auth domain ID, separate multiple with comma or space',
		docsAnchor: 'auth-domain',
	},
	'cloud-integration': {
		label: 'Cloud Integrations',
		description:
			'AWS, Azure and GCP accounts connected to the workspace, and the services they collect from.',
		icon: Unplug,
		selectorPlaceholder:
			'Type cloud integration account ID, separate multiple with comma or space',
		docsAnchor: 'cloud-integration',
	},
	'deployment-host': {
		label: 'Workspace URLs',
		description:
			'The deployment hosts the workspace answers on, including its custom subdomain.',
		icon: Link2,
		selectorPlaceholder: 'Type * to cover the workspace URLs',
		docsAnchor: 'deployment-host',
	},
	'logs-field': {
		label: 'Log Fields',
		description:
			'Field keys and values of logs, as offered in filters and dashboard variables.',
		icon: Logs,
		selectorPlaceholder: 'Type * to cover all log fields',
		docsAnchor: 'logs-field',
		wildcardOnly: true,
	},
	'traces-field': {
		label: 'Trace Fields',
		description:
			'Field keys and values of traces, as offered in filters and dashboard variables.',
		icon: DraftingCompass,
		selectorPlaceholder: 'Type * to cover all trace fields',
		docsAnchor: 'traces-field',
		wildcardOnly: true,
	},
	'metrics-field': {
		label: 'Metric Fields',
		description: 'Metric names, metadata, and attribute keys and values.',
		icon: ChartLine,
		selectorPlaceholder: 'Type * to cover all metric fields',
		docsAnchor: 'metrics-field',
		wildcardOnly: true,
	},
	'audit-logs-field': {
		label: 'Audit Log Fields',
		description: 'Field keys and values of audit logs.',
		icon: FileLock,
		selectorPlaceholder: 'Type * to cover all audit log fields',
		docsAnchor: 'audit-logs-field',
		wildcardOnly: true,
	},
	'meter-metrics-field': {
		label: 'Meter Metric Fields',
		description: 'Field keys and values of usage metering data.',
		icon: Gauge,
		selectorPlaceholder: 'Type * to cover all meter metric fields',
		docsAnchor: 'meter-metrics-field',
		wildcardOnly: true,
	},
	organization: {
		label: 'Organization',
		description: 'The workspace organization and its display name.',
		icon: Building,
		selectorPlaceholder: 'Type * to cover the workspace organization',
		docsAnchor: 'organization',
	},
};

export const RESOURCE_ORDER = (
	Object.keys(RESOURCE_PANELS) as AuthZResource[]
).sort((left, right) =>
	RESOURCE_PANELS[left].label.localeCompare(RESOURCE_PANELS[right].label),
);

export function getResourcePanel(resource: AuthZResource): ResourcePanelConfig {
	const panel = RESOURCE_PANELS[resource];

	if (panel) {
		return panel;
	}

	// Ideally we will have all the resources mapped by compile time, in case we forgot or we are using a backend
	// that is newer than frontend, we should have this as fallback to avoid crashing the UI
	return {
		label: resource,
		description: 'Manage permissions for this resource.',
		icon: Shield,
		selectorPlaceholder: 'Type ID, separate multiple with comma or space',
		docsAnchor: '',
	};
}

export function getResourceVerbs(
	resource: AuthZResource,
): readonly AuthZVerb[] {
	const match = permissionsType.data.resources.find(
		(entry) => entry.kind === resource,
	);

	if (!match) {
		return [];
	}

	// Role resource cannot have assignee verb
	// TODO(H4ad): Remove this once we get rid of frontend/lib/authz/hooks/useAuthZ/legacy.ts
	if (resource === 'role') {
		return match.allowedVerbs.filter((verb) => verb !== 'assignee');
	}

	return match.allowedVerbs;
}

export function getResourceType(resource: AuthZResource): CoretypesTypeDTO {
	const match = permissionsType.data.resources.find(
		(entry) => entry.kind === resource,
	);
	return match
		? (match.type as CoretypesTypeDTO)
		: CoretypesTypeDTO.metaresource;
}

export function supportsOnlySelected(
	resource: AuthZResource,
	verb: AuthZVerb,
): verb is ObjectScopedVerb {
	if (getResourcePanel(resource).wildcardOnly) {
		return false;
	}

	return OBJECT_SCOPED_VERB_SET.has(verb);
}
