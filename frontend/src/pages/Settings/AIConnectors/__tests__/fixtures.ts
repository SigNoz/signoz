import { AI_API_PATH } from 'api/AIAPIInstance';
import {
	type CatalogEntryResponseDTO,
	type CatalogListResponseDTO,
	type ConnectionDetailResponseDTO,
	type ConnectionListResponseDTO,
	type ConnectionSummaryResponseDTO,
	ConnectorAuthModeDTO,
	ConnectorStatusDTO,
	ConnectorToolPolicyDTO,
	ToolPolicySourceDTO,
} from '@signozhq/noz-client';
import { rest } from 'mocks-server/server';
import type { RequestHandler } from 'msw';

export const AI_BACKEND_URL = 'http://ai-assistant.test';
export const CONNECTORS_URL = `${AI_BACKEND_URL}${AI_API_PATH}/connectors`;
export const CONNECTIONS_URL = `${CONNECTORS_URL}/connections`;
export const CONNECTION_ID = 'conn-dd-1';
export const CONNECTION_URL = `${CONNECTIONS_URL}/${CONNECTION_ID}`;
export const CONFIG_GENERATION = 3;
export const IF_MATCH_GENERATION = `"${CONFIG_GENERATION}"`;

export const DATADOG_CATALOG_ENTRY: CatalogEntryResponseDTO = {
	connectorKey: 'datadog',
	displayName: 'Datadog',
	description: 'Query Datadog dashboards, monitors, metrics, logs, and traces.',
	iconKey: 'datadog',
	defaultNamespaceSlug: 'datadog',
	routingHint:
		'Use Datadog tools to read Datadog dashboards, monitors, logs and traces.',
	defaultSite: 'us1',
	sites: [
		{ code: 'us1', label: 'US1', host: 'mcp.datadoghq.com' },
		{ code: 'eu1', label: 'EU1', host: 'mcp.datadoghq.eu' },
	],
	authRecipes: [
		{
			mode: ConnectorAuthModeDTO.api_app_key,
			label: 'API + Application Key',
			description: 'Datadog API and Application keys.',
			leastPrivilegeGuide: 'Use a read-only scoped Application Key.',
			fields: [
				{
					name: 'api_key',
					label: 'API Key',
					description: 'Your Datadog organization API key.',
					required: true,
					secret: true,
				},
				{
					name: 'app_key',
					label: 'Application Key',
					description: 'Your scoped Datadog Application key.',
					required: true,
					secret: true,
				},
			],
		},
	],
};

export const CATALOG_BY_KEY = new Map<string, CatalogEntryResponseDTO>([
	[DATADOG_CATALOG_ENTRY.connectorKey, DATADOG_CATALOG_ENTRY],
]);

export const EXISTING_SUMMARY: ConnectionSummaryResponseDTO = {
	id: CONNECTION_ID,
	connectorKey: 'datadog',
	displayName: 'Datadog Prod',
	namespaceSlug: 'datadog',
	providerSite: 'us1',
	iconKey: 'datadog',
	enabled: true,
	status: ConnectorStatusDTO.healthy,
	resourcesEnabled: true,
	configGeneration: CONFIG_GENERATION,
	currentCredentialGeneration: 1,
	currentSnapshotVersion: 1,
	toolCount: 2,
	autoToolCount: 1,
	resourceCount: 4,
	softAutoToolsWarning: false,
	lastHealthCheckAt: '2026-12-08T01:00:00Z',
	healthFailureCount: 0,
	healthErrorCode: null,
	routingNote: 'Use for legacy APM',
	createdBy: 'admin@example.com',
	updatedBy: 'admin@example.com',
	createdAt: '2026-12-08T00:00:00Z',
	updatedAt: '2026-12-08T01:00:00Z',
};

export const EXISTING_DETAIL: ConnectionDetailResponseDTO = {
	...EXISTING_SUMMARY,
	authMode: ConnectorAuthModeDTO.api_app_key,
	maskedCredentials: {
		api_key: '••••1234',
		app_key: '••••5678',
	},
	providerIdentity: null,
	tools: [
		{
			toolName: 'list_dashboards',
			title: 'List Dashboards',
			description: 'List Datadog dashboards',
			annotations: { readOnlyHint: true },
			defaultPolicy: ConnectorToolPolicyDTO.auto,
			effectivePolicy: ConnectorToolPolicyDTO.auto,
			policySource: ToolPolicySourceDTO.catalog_default,
			adminOverride: null,
			toolSchemaHash: 'hash-1',
		},
		{
			toolName: 'create_monitor',
			title: 'Create Monitor',
			description: 'Create a Datadog monitor',
			annotations: { readOnlyHint: false },
			defaultPolicy: ConnectorToolPolicyDTO.ask,
			effectivePolicy: ConnectorToolPolicyDTO.ask,
			policySource: ToolPolicySourceDTO.default_ask,
			adminOverride: null,
			toolSchemaHash: 'hash-2',
		},
	],
	resources: [],
};

const CATALOG_RESPONSE: CatalogListResponseDTO = {
	catalogRevision: 'v1',
	items: [DATADOG_CATALOG_ENTRY],
};

export function connectorReadHandlers(
	connections: ConnectionSummaryResponseDTO[] = [EXISTING_SUMMARY],
): RequestHandler[] {
	const list: ConnectionListResponseDTO = {
		items: connections,
		nextCursor: null,
	};
	return [
		rest.get(`${CONNECTORS_URL}/catalog`, (_req, res, ctx) =>
			res(ctx.json(CATALOG_RESPONSE)),
		),
		rest.get(CONNECTIONS_URL, (_req, res, ctx) => res(ctx.json(list))),
		rest.get(CONNECTION_URL, (_req, res, ctx) => res(ctx.json(EXISTING_DETAIL))),
	];
}
