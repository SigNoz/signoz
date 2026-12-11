/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import {
	type CatalogEntryResponseDTO,
	type CatalogListResponseDTO,
	type ConnectionDetailResponseDTO,
	type ConnectionListResponseDTO,
	type ConnectionSummaryResponseDTO,
	ConnectorAuthModeDTO,
	ConnectorStatusDTO,
	ConnectorToolPolicyDTO,
	type ConnectorToolSummaryResponseDTO,
	ErrorCodeDTO,
	type RefreshConnectionResponseDTO,
	type TestConnectionResponseDTO,
	ToolPolicySourceDTO,
} from '@signozhq/noz-client';

export const CONNECTION_STATUSES = [
	ConnectorStatusDTO.healthy,
	ConnectorStatusDTO.degraded,
	ConnectorStatusDTO.auth_invalid,
	ConnectorStatusDTO.unhealthy,
	ConnectorStatusDTO.pending,
] as const;

export type ConnectionStatus = (typeof CONNECTION_STATUSES)[number];

export const DATADOG_ENTRY: CatalogEntryResponseDTO = {
	connectorKey: 'datadog',
	displayName: 'Datadog',
	description:
		"Connect Datadog's hosted MCP server to inspect dashboards, monitors, logs, traces, metrics, and incidents from Noz for cross-stack RCA and migration to SigNoz.",
	iconKey: 'datadog',
	defaultNamespaceSlug: 'datadog',
	routingHint:
		'Use Datadog tools to read Datadog dashboards, monitors, logs and traces.',
	defaultSite: 'us1',
	sites: [
		{ code: 'us1', label: 'US1 (datadoghq.com)', host: 'mcp.datadoghq.com' },
		{
			code: 'us3',
			label: 'US3 (us3.datadoghq.com)',
			host: 'mcp.us3.datadoghq.com',
		},
		{
			code: 'us5',
			label: 'US5 (us5.datadoghq.com)',
			host: 'mcp.us5.datadoghq.com',
		},
		{ code: 'eu1', label: 'EU1 (datadoghq.eu)', host: 'mcp.datadoghq.eu' },
		{
			code: 'ap1',
			label: 'AP1 (ap1.datadoghq.com)',
			host: 'mcp.ap1.datadoghq.com',
		},
		{
			code: 'ap2',
			label: 'AP2 (ap2.datadoghq.com)',
			host: 'mcp.ap2.datadoghq.com',
		},
		{
			code: 'us1_fed',
			label: 'US1-FED (ddog-gov.com)',
			host: 'mcp.ddog-gov.com',
		},
	],
	authRecipes: [
		{
			mode: ConnectorAuthModeDTO.api_app_key,
			label: 'API Key + Application Key',
			description: 'An organization API key and a scoped Application key.',
			leastPrivilegeGuide:
				"Create a dedicated Datadog Service Account with the built-in Datadog Read Only Role and mint a scoped Application Key for it. Never use an admin user's key.",
			fields: [
				{
					name: 'api_key',
					label: 'Datadog API Key',
					description: 'Organization API key (DD_API_KEY).',
					required: true,
					secret: true,
				},
				{
					name: 'app_key',
					label: 'Datadog Application Key',
					description:
						'Application key scoped to a Read Only role or minimal read scopes (dashboards_read, monitors_read, logs_read_data, apm_read, metrics_read).',
					required: true,
					secret: true,
				},
			],
		},
		{
			mode: ConnectorAuthModeDTO.bearer_token,
			label: 'Service / Personal Access Token',
			description: 'A Datadog access token sent as a bearer token.',
			leastPrivilegeGuide:
				'Issue the token from a service account holding the Datadog Read Only Role.',
			fields: [
				{
					name: 'token',
					label: 'Access Token',
					description: 'Service account or personal access token.',
					required: true,
					secret: true,
				},
			],
		},
	],
};

export const catalogResponse = (): CatalogListResponseDTO => ({
	catalogRevision: '2026-12-01',
	items: [DATADOG_ENTRY],
});

const CONNECTIONS: Pick<
	ConnectionSummaryResponseDTO,
	'id' | 'displayName' | 'namespaceSlug' | 'providerSite' | 'routingNote'
>[] = [
	{
		id: 'conn-datadog-prod',
		displayName: 'Datadog Prod',
		namespaceSlug: 'datadog',
		providerSite: 'us1',
		routingNote: 'Use for legacy APM services not yet migrated to SigNoz',
	},
	{
		id: 'conn-datadog-eu',
		displayName: 'Datadog EU',
		namespaceSlug: 'datadog_eu',
		providerSite: 'eu1',
		routingNote: null,
	},
	{
		id: 'conn-datadog-staging',
		displayName: 'Datadog Staging',
		namespaceSlug: 'datadog_staging',
		providerSite: 'us5',
		routingNote: 'Staging monitors only',
	},
	{
		id: 'conn-datadog-gov',
		displayName: 'Datadog Gov',
		namespaceSlug: 'datadog_gov',
		providerSite: 'us1_fed',
		routingNote: null,
	},
];

export const MAX_CONNECTIONS = CONNECTIONS.length;

const TOOLS: [name: string, title: string, readOnly: boolean][] = [
	['search_datadog_dashboards', 'Search dashboards', true],
	['get_datadog_dashboard', 'Get dashboard', true],
	['search_datadog_monitors', 'Search monitors', true],
	['get_datadog_monitor', 'Get monitor', true],
	['search_datadog_logs', 'Search logs', true],
	['search_datadog_spans', 'Search spans', true],
	['get_datadog_trace', 'Get trace', true],
	['get_datadog_metric', 'Query metric', true],
	['search_datadog_incidents', 'Search incidents', true],
	['search_datadog_services', 'Search services', true],
	['create_datadog_notebook', 'Create notebook', false],
	['mute_datadog_monitor', 'Mute monitor', false],
];

export const MAX_TOOLS = TOOLS.length;

const tools = (count: number): ConnectorToolSummaryResponseDTO[] =>
	TOOLS.slice(0, count).map(([toolName, title, readOnly]) => {
		const policy = readOnly
			? ConnectorToolPolicyDTO.auto
			: ConnectorToolPolicyDTO.ask;
		return {
			toolName,
			title,
			description: `${title} in Datadog.`,
			annotations: { readOnlyHint: readOnly },
			defaultPolicy: policy,
			effectivePolicy: policy,
			policySource: readOnly
				? ToolPolicySourceDTO.vendor_read_only_annotation
				: ToolPolicySourceDTO.default_ask,
			adminOverride: null,
			toolSchemaHash: `sha256:${toolName}`,
		};
	});

/** Only the first connection takes the status control; the rest stay healthy. */
const summary = (
	index: number,
	status: ConnectionStatus,
	toolCount: number,
): ConnectionSummaryResponseDTO => {
	const rowStatus = index === 0 ? status : ConnectorStatusDTO.healthy;
	const listed = tools(toolCount);
	return {
		...CONNECTIONS[index],
		connectorKey: 'datadog',
		iconKey: 'datadog',
		enabled: true,
		status: rowStatus,
		resourcesEnabled: true,
		configGeneration: 3,
		currentCredentialGeneration: 1,
		currentSnapshotVersion: 2,
		toolCount: listed.length,
		autoToolCount: listed.filter(
			(tool) => tool.effectivePolicy === ConnectorToolPolicyDTO.auto,
		).length,
		resourceCount: 4,
		softAutoToolsWarning: false,
		lastHealthCheckAt: '2026-12-08T09:30:00Z',
		healthFailureCount: rowStatus === ConnectorStatusDTO.healthy ? 0 : 3,
		healthErrorCode:
			rowStatus === ConnectorStatusDTO.auth_invalid
				? ErrorCodeDTO.connector_auth_invalid
				: rowStatus === ConnectorStatusDTO.unhealthy
					? ErrorCodeDTO.connector_unreachable
					: null,
		createdBy: 'admin@signoz.io',
		updatedBy: 'admin@signoz.io',
		createdAt: '2026-11-20T10:00:00Z',
		updatedAt: '2026-12-08T09:30:00Z',
	};
};

export const connectionsResponse = (
	count: number,
	status: ConnectionStatus,
	toolCount: number,
): ConnectionListResponseDTO => ({
	items: Array.from({ length: count }, (_, index) =>
		summary(index, status, toolCount),
	),
	nextCursor: null,
});

export const connectionDetail = (
	id: string,
	status: ConnectionStatus,
	toolCount: number,
): ConnectionDetailResponseDTO => {
	const index = Math.max(
		0,
		CONNECTIONS.findIndex((connection) => connection.id === id),
	);
	return {
		...summary(index, status, toolCount),
		authMode: ConnectorAuthModeDTO.api_app_key,
		maskedCredentials: { api_key: '••••••••3f9a', app_key: '••••••••c21e' },
		providerIdentity: null,
		tools: tools(toolCount),
		resources: [],
	};
};

export const testResponse = (toolCount: number): TestConnectionResponseDTO => ({
	ok: true,
	status: ConnectorStatusDTO.healthy,
	errorCode: null,
	message: 'Connection healthy',
	protocolRevision: '2025-06-18',
	toolCount,
	resourceCount: 4,
	providerIdentity: null,
});

export const refreshResponse = (
	id: string,
	toolCount: number,
): RefreshConnectionResponseDTO => ({
	connectionId: id,
	snapshotVersion: 3,
	contentHash: 'sha256:storybook',
	snapshotChanged: false,
	changedTools: [],
	demotedTools: [],
	toolCount,
	resourceCount: 4,
	status: ConnectorStatusDTO.healthy,
});

export const connectorsDisabledError = {
	status: 'error',
	error: {
		code: ErrorCodeDTO.connectors_disabled,
		message: 'External MCP connectors are disabled.',
	},
};
