import { AxiosError } from 'axios';
import * as connectorsApi from 'api/ai-assistant/connectors';
import {
	BulkToolPolicyActionDTO,
	ConnectorAuthModeDTO,
	ConnectorErrorCodeDTO,
	ConnectorStatusDTO,
	ConnectorToolPolicyDTO,
	ToolPolicySourceDTO,
	type CatalogEntryDTO,
	type ConnectionDetailDTO,
	type ConnectionSummaryDTO,
} from 'api/ai-assistant/connectors.types';
import { useIsAIAssistantEnabled } from 'hooks/useIsAIAssistantEnabled';
import { logEventMock } from '__tests__/logEventMock';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';
import { USER_ROLES } from 'types/roles';

import AIConnectors from '..';

jest.mock('hooks/useIsAIAssistantEnabled', () => ({
	useIsAIAssistantEnabled: jest.fn(),
}));

jest.mock('api/ai-assistant/connectors');

const mockUseIsAIAssistantEnabled = jest.mocked(useIsAIAssistantEnabled);
const mockListCatalog = jest.mocked(connectorsApi.listConnectorCatalog);
const mockListConnections = jest.mocked(connectorsApi.listConnectorConnections);
const mockGetConnection = jest.mocked(connectorsApi.getConnectorConnection);
const mockCreateConnection = jest.mocked(
	connectorsApi.createConnectorConnection,
);
const mockUpdateConnection = jest.mocked(
	connectorsApi.updateConnectorConnection,
);
const mockDeleteConnection = jest.mocked(
	connectorsApi.deleteConnectorConnection,
);
const mockTestConnection = jest.mocked(connectorsApi.testConnectorConnection);
const mockRefreshConnection = jest.mocked(
	connectorsApi.refreshConnectorConnection,
);

const DATADOG_CATALOG_ENTRY: CatalogEntryDTO = {
	connectorKey: 'datadog',
	displayName: 'Datadog',
	description: 'Query Datadog dashboards, monitors, metrics, logs, and traces.',
	iconKey: 'datadog',
	defaultNamespaceSlug: 'datadog',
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

const EXISTING_SUMMARY: ConnectionSummaryDTO = {
	id: 'conn-dd-1',
	connectorKey: 'datadog',
	displayName: 'Datadog Prod',
	namespaceSlug: 'datadog',
	providerSite: 'us1',
	iconKey: 'datadog',
	enabled: true,
	status: ConnectorStatusDTO.healthy,
	resourcesEnabled: true,
	configGeneration: 3,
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

const EXISTING_DETAIL: ConnectionDetailDTO = {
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

function makeAxiosError(
	status: number,
	code: ConnectorErrorCodeDTO,
): AxiosError {
	const err = new AxiosError('Request failed');
	err.response = {
		status,
		data: { error: { code, message: 'backend error' } },
	} as AxiosError['response'];
	return err;
}

describe('AIConnectors', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockUseIsAIAssistantEnabled.mockReturnValue(true);
		mockListCatalog.mockResolvedValue({
			catalogRevision: 'v1',
			items: [DATADOG_CATALOG_ENTRY],
		});
		mockListConnections.mockResolvedValue({
			items: [EXISTING_SUMMARY],
			nextCursor: null,
		});
		mockGetConnection.mockResolvedValue(EXISTING_DETAIL);
		mockCreateConnection.mockResolvedValue(EXISTING_DETAIL);
		mockUpdateConnection.mockResolvedValue({
			...EXISTING_DETAIL,
			configGeneration: 4,
		});
		mockDeleteConnection.mockResolvedValue(undefined);
		mockTestConnection.mockResolvedValue({
			ok: true,
			status: ConnectorStatusDTO.healthy,
			message: 'Connected',
			toolCount: 2,
			resourceCount: 4,
		});
		mockRefreshConnection.mockResolvedValue({
			connectionId: 'conn-dd-1',
			snapshotVersion: 2,
			contentHash: 'abc',
			snapshotChanged: true,
			changedTools: [],
			demotedTools: [],
			toolCount: 2,
			resourceCount: 4,
			status: ConnectorStatusDTO.healthy,
		});
	});

	it('renders an assistant-disabled callout and skips connector API calls when Noz is disabled', () => {
		mockUseIsAIAssistantEnabled.mockReturnValue(false);

		render(<AIConnectors />, undefined, { role: USER_ROLES.ADMIN });

		expect(
			screen.getByTestId('noz-connectors-assistant-disabled'),
		).toBeInTheDocument();
		expect(mockListCatalog).not.toHaveBeenCalled();
		expect(mockListConnections).not.toHaveBeenCalled();
	});

	it('renders a feature-disabled callout when backend returns connectors_disabled', async () => {
		mockListCatalog.mockRejectedValue(
			makeAxiosError(403, ConnectorErrorCodeDTO.connectors_disabled),
		);
		mockListConnections.mockRejectedValue(
			makeAxiosError(403, ConnectorErrorCodeDTO.connectors_disabled),
		);

		render(<AIConnectors />, undefined, { role: USER_ROLES.ADMIN });

		await expect(
			screen.findByTestId('noz-connectors-feature-disabled'),
		).resolves.toBeInTheDocument();
	});

	it('enforces read-only mode for non-admin viewers', async () => {
		render(<AIConnectors />, undefined, { role: USER_ROLES.VIEWER });

		await expect(
			screen.findByTestId('connector-row-conn-dd-1'),
		).resolves.toBeInTheDocument();
		expect(
			screen.getByTestId('noz-connectors-readonly-callout'),
		).toBeInTheDocument();
		expect(
			screen.queryByTestId('connect-datadog-button'),
		).not.toBeInTheDocument();
		expect(
			screen.queryByTestId('connector-test-button-conn-dd-1'),
		).not.toBeInTheDocument();
		expect(
			screen.getByTestId('connector-manage-button-conn-dd-1'),
		).toHaveTextContent('View');
	});

	it('allows an admin to connect Datadog with credentials and sends an Idempotency-Key', async () => {
		const user = userEvent.setup();
		mockListConnections.mockResolvedValue({ items: [], nextCursor: null });

		render(<AIConnectors />, undefined, { role: USER_ROLES.ADMIN });

		const connectBtn = await screen.findByTestId('connect-datadog-button');
		await user.click(connectBtn);

		await expect(
			screen.findByTestId('connect-connector-dialog'),
		).resolves.toBeInTheDocument();

		await user.type(
			screen.getByTestId('connector-cred-api_key-field'),
			'dd-api-key',
		);
		await user.type(
			screen.getByTestId('connector-cred-app_key-field'),
			'dd-app-key',
		);
		await user.click(screen.getByTestId('connect-connector-submit'));

		await waitFor(() => {
			expect(mockCreateConnection).toHaveBeenCalledTimes(1);
		});

		const [body, idempotencyKey] = mockCreateConnection.mock.calls[0];
		expect(body).toMatchObject({
			connectorKey: 'datadog',
			displayName: 'Datadog',
			providerSite: 'us1',
			authMode: ConnectorAuthModeDTO.api_app_key,
			credentials: {
				api_key: 'dd-api-key',
				app_key: 'dd-app-key',
			},
			resourcesEnabled: true,
		});
		expect(typeof idempotencyKey).toBe('string');
		expect(idempotencyKey).toMatch(/^conn-datadog-/);
	});

	it('sends the requested connector as an analytics event', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);

		render(<AIConnectors />, undefined, { role: USER_ROLES.VIEWER });

		await user.click(await screen.findByTestId('request-connector-button'));
		await user.type(
			await screen.findByTestId('request-connector-name-input-field'),
			'Grafana',
		);
		await user.click(screen.getByTestId('request-connector-submit'));

		expect(logEventMock).toHaveBeenCalledWith(
			'AI Assistant: Connector requested',
			{ connector: 'Grafana' },
		);
	});

	it('disables every row policy toggle while a bulk action is saving', async () => {
		const user = userEvent.setup();
		mockUpdateConnection.mockReturnValue(new Promise(() => {}));

		render(<AIConnectors />, undefined, { role: USER_ROLES.ADMIN });

		await user.click(
			await screen.findByTestId('connector-manage-button-conn-dd-1'),
		);
		const group = await screen.findByTestId('tool-policy-group-create_monitor');
		expect(group).not.toHaveAttribute('data-disabled');

		await user.click(screen.getByTestId('bulk-policy-menu'));
		await user.click(await screen.findByTestId('bulk-policy-auto_read_only'));

		await waitFor(() => {
			expect(
				screen.getByTestId('tool-policy-group-create_monitor'),
			).toHaveAttribute('data-disabled');
		});
	});

	it('saves a single tool policy against the current config generation', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);

		render(<AIConnectors />, undefined, { role: USER_ROLES.ADMIN });

		await user.click(
			await screen.findByTestId('connector-manage-button-conn-dd-1'),
		);
		await user.click(await screen.findByTestId('tool-policy-create_monitor-off'));

		await waitFor(() => {
			expect(mockUpdateConnection).toHaveBeenCalledWith(
				'conn-dd-1',
				{ toolPolicies: { create_monitor: ConnectorToolPolicyDTO.off } },
				3,
			);
		});
	});

	it('applies a bulk policy action from the Bulk actions menu', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);

		render(<AIConnectors />, undefined, { role: USER_ROLES.ADMIN });

		await user.click(
			await screen.findByTestId('connector-manage-button-conn-dd-1'),
		);
		await user.click(await screen.findByTestId('bulk-policy-menu'));
		await user.click(await screen.findByTestId('bulk-policy-auto_read_only'));

		await waitFor(() => {
			expect(mockUpdateConnection).toHaveBeenCalledWith(
				'conn-dd-1',
				{ bulkToolPolicy: BulkToolPolicyActionDTO.auto_read_only },
				3,
			);
		});
	});

	it('deletes the connection after confirming in the drawer', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);

		render(<AIConnectors />, undefined, { role: USER_ROLES.ADMIN });

		await user.click(
			await screen.findByTestId('connector-manage-button-conn-dd-1'),
		);
		await user.click(await screen.findByTestId('drawer-delete-button'));
		await user.click(
			await screen.findByTestId('delete-connector-alert-dialog-confirm'),
		);

		await waitFor(() => {
			expect(mockDeleteConnection).toHaveBeenCalledWith('conn-dd-1', 3);
		});
	});
});
