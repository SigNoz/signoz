import { setAIBackendUrl } from 'api/AIAPIInstance';
import {
	ConnectorAuthModeDTO,
	ConnectorErrorCodeDTO,
	ConnectorStatusDTO,
	type CreateConnectionRequestDTO,
	type TestConnectionResponseDTO,
} from 'api/ai-assistant/connectors.types';
import { createErrorResponse, rest, server } from 'mocks-server/server';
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
import { AIConnectorEvents } from '../events';
import {
	AI_BACKEND_URL,
	CONNECTIONS_URL,
	CONNECTION_URL,
	CONNECTORS_URL,
	EXISTING_DETAIL,
	EXISTING_SUMMARY,
	connectorReadHandlers,
} from './fixtures';

const connectorsDisabled = createErrorResponse(
	403,
	ConnectorErrorCodeDTO.connectors_disabled,
	'backend error',
);

async function submitDatadogCredentials(
	user: ReturnType<typeof userEvent.setup>,
): Promise<void> {
	await user.click(await screen.findByTestId('connect-datadog-button'));
	await user.click(await screen.findByTestId('connector-cred-api_key-field'));
	await user.paste('dd-api-key');
	await user.click(screen.getByTestId('connector-cred-app_key-field'));
	await user.paste('dd-app-key');
	await user.click(screen.getByTestId('connect-connector-submit'));
}

describe('AIConnectors', () => {
	beforeAll(() => setAIBackendUrl(AI_BACKEND_URL));
	afterAll(() => setAIBackendUrl(null));

	beforeEach(() => {
		server.use(...connectorReadHandlers());
	});

	it('renders a feature-disabled callout when backend returns connectors_disabled', async () => {
		server.use(
			rest.get(`${CONNECTORS_URL}/catalog`, connectorsDisabled),
			rest.get(CONNECTIONS_URL, connectorsDisabled),
		);

		render(<AIConnectors />, undefined, { role: USER_ROLES.ADMIN });

		await expect(
			screen.findByTestId('ai-connectors-feature-disabled'),
		).resolves.toBeInTheDocument();
	});

	it('enforces read-only mode for non-admin viewers', async () => {
		render(<AIConnectors />, undefined, { role: USER_ROLES.VIEWER });

		await expect(
			screen.findByTestId('connector-row-conn-dd-1'),
		).resolves.toBeInTheDocument();
		expect(
			screen.getByTestId('ai-connectors-readonly-callout'),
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
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onCreate = jest.fn<void, [CreateConnectionRequestDTO, string | null]>();
		server.use(
			...connectorReadHandlers([]),
			rest.post(CONNECTIONS_URL, async (req, res, ctx) => {
				onCreate(await req.json(), req.headers.get('Idempotency-Key'));
				return res(ctx.json(EXISTING_DETAIL));
			}),
		);

		render(<AIConnectors />, undefined, { role: USER_ROLES.ADMIN });

		await submitDatadogCredentials(user);

		await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1));
		const [body, idempotencyKey] = onCreate.mock.calls[0];
		expect(body).toStrictEqual({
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

	it('logs the page view once the connections load', async () => {
		render(<AIConnectors />, undefined, { role: USER_ROLES.ADMIN });

		await waitFor(() =>
			expect(logEventMock).toHaveBeenCalledWith(AIConnectorEvents.PageViewed, {
				role: USER_ROLES.ADMIN,
				connectionCount: 1,
				connectorsDisabled: false,
			}),
		);
	});

	it('logs a successful connect without credential values', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		server.use(
			...connectorReadHandlers([]),
			rest.post(CONNECTIONS_URL, (_req, res, ctx) =>
				res(ctx.json(EXISTING_DETAIL)),
			),
		);

		render(<AIConnectors />, undefined, { role: USER_ROLES.ADMIN });

		await submitDatadogCredentials(user);

		await waitFor(() =>
			expect(logEventMock).toHaveBeenCalledWith(AIConnectorEvents.Connected, {
				connectorKey: 'datadog',
				connectionId: EXISTING_DETAIL.id,
				authMode: ConnectorAuthModeDTO.api_app_key,
				providerSite: 'us1',
				toolCount: EXISTING_DETAIL.toolCount,
				resourcesEnabled: true,
				hasRoutingNote: false,
			}),
		);
		expect(logEventMock).toHaveBeenCalledWith(
			AIConnectorEvents.ConnectDialogOpened,
			{ connectorKey: 'datadog', connectedCount: 0 },
		);
		expect(JSON.stringify(logEventMock.mock.calls)).not.toMatch(
			/dd-api-key|dd-app-key/,
		);
	});

	it('logs a failed connect with its error code', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		server.use(
			...connectorReadHandlers([]),
			rest.post(
				CONNECTIONS_URL,
				createErrorResponse(
					422,
					ConnectorErrorCodeDTO.connector_auth_invalid,
					'bad keys',
				),
			),
		);

		render(<AIConnectors />, undefined, { role: USER_ROLES.ADMIN });

		await submitDatadogCredentials(user);

		await waitFor(() =>
			expect(logEventMock).toHaveBeenCalledWith(AIConnectorEvents.ConnectFailed, {
				connectorKey: 'datadog',
				authMode: ConnectorAuthModeDTO.api_app_key,
				providerSite: 'us1',
				errorCode: ConnectorErrorCodeDTO.connector_auth_invalid,
			}),
		);
	});

	it('logs a connection test from the list with its result', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const testResult: TestConnectionResponseDTO = {
			ok: false,
			status: ConnectorStatusDTO.auth_invalid,
			errorCode: ConnectorErrorCodeDTO.connector_auth_invalid,
			message: 'Upstream rejected the credentials',
			toolCount: 0,
			resourceCount: 0,
		};
		server.use(
			rest.post(`${CONNECTION_URL}/test`, (_req, res, ctx) =>
				res(ctx.json(testResult)),
			),
		);

		render(<AIConnectors />, undefined, { role: USER_ROLES.ADMIN });

		await user.click(
			await screen.findByTestId(`connector-test-button-${EXISTING_DETAIL.id}`),
		);

		await waitFor(() =>
			expect(logEventMock).toHaveBeenCalledWith(AIConnectorEvents.Tested, {
				connectorKey: 'datadog',
				connectionId: EXISTING_DETAIL.id,
				source: 'list',
				ok: false,
				status: ConnectorStatusDTO.auth_invalid,
				errorCode: ConnectorErrorCodeDTO.connector_auth_invalid,
				toolCount: 0,
			}),
		);
	});

	it('logs opening a connection from its row', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);

		render(<AIConnectors />, undefined, { role: USER_ROLES.VIEWER });

		await user.click(
			await screen.findByTestId(`connector-manage-button-${EXISTING_DETAIL.id}`),
		);

		expect(logEventMock).toHaveBeenCalledWith(AIConnectorEvents.DetailsOpened, {
			connectorKey: 'datadog',
			connectionId: EXISTING_DETAIL.id,
			status: ConnectorStatusDTO.healthy,
			source: 'list',
		});
	});

	it('logs opening a connection from a shared link', async () => {
		render(<AIConnectors />, undefined, {
			role: USER_ROLES.VIEWER,
			initialRoute: `/settings/ai-connectors?connection=${EXISTING_DETAIL.id}`,
		});

		await waitFor(() =>
			expect(logEventMock).toHaveBeenCalledWith(AIConnectorEvents.DetailsOpened, {
				connectorKey: 'datadog',
				connectionId: EXISTING_DETAIL.id,
				status: ConnectorStatusDTO.healthy,
				source: 'link',
			}),
		);
	});

	it('logs the page view only once when the connections refetch', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		let listCalls = 0;
		server.use(
			rest.get(CONNECTIONS_URL, (_req, res, ctx) => {
				listCalls += 1;
				const items = listCalls === 1 ? [EXISTING_SUMMARY] : [];
				return res(ctx.json({ items, nextCursor: null }));
			}),
			rest.post(`${CONNECTION_URL}/test`, (_req, res, ctx) =>
				res(
					ctx.json({
						ok: true,
						status: ConnectorStatusDTO.healthy,
						message: '',
						toolCount: 2,
						resourceCount: 4,
					}),
				),
			),
		);

		render(<AIConnectors />, undefined, { role: USER_ROLES.ADMIN });

		await user.click(
			await screen.findByTestId(`connector-test-button-${EXISTING_DETAIL.id}`),
		);
		await expect(
			screen.findByTestId('ai-connectors-empty'),
		).resolves.toBeInTheDocument();

		const pageViews = logEventMock.mock.calls.filter(
			([eventName]) => eventName === AIConnectorEvents.PageViewed,
		);
		expect(pageViews).toHaveLength(1);
	});

	it('opens the connection drawer from the connection URL param', async () => {
		render(<AIConnectors />, undefined, {
			role: USER_ROLES.ADMIN,
			initialRoute: '/settings/ai-connectors?connection=conn-dd-1',
		});

		await expect(
			screen.findByTestId('masked-cred-api_key'),
		).resolves.toHaveTextContent('••••1234');
	});
});
