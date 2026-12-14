import { setAIBackendUrl } from 'api/AIAPIInstance';
import {
	ConnectorAuthModeDTO,
	type CreateConnectionRequestDTO,
	ErrorCodeDTO,
} from '@signozhq/noz-client';
import { setupAuthzAdmin } from 'lib/authz/utils/authz-test-utils';
import { createErrorResponse, rest, server } from 'mocks-server/server';
import { logEventMock } from '__tests__/logEventMock';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import AIConnectors from '..';
import {
	AI_BACKEND_URL,
	CONNECTIONS_URL,
	CONNECTORS_URL,
	EXISTING_DETAIL,
	connectorReadHandlers,
} from './fixtures';

const connectorsDisabled = createErrorResponse(
	403,
	ErrorCodeDTO.connectors_disabled,
	'backend error',
);

describe('AIConnectors', () => {
	beforeAll(() => setAIBackendUrl(AI_BACKEND_URL));
	afterAll(() => setAIBackendUrl(null));

	beforeEach(() => {
		server.use(setupAuthzAdmin(), ...connectorReadHandlers());
	});

	it('renders a feature-disabled callout when backend returns connectors_disabled', async () => {
		server.use(
			rest.get(`${CONNECTORS_URL}/catalog`, connectorsDisabled),
			rest.get(CONNECTIONS_URL, connectorsDisabled),
		);

		render(<AIConnectors />);

		await expect(
			screen.findByTestId('ai-connectors-feature-disabled'),
		).resolves.toBeInTheDocument();
	});

	it('connects Datadog with credentials and sends an Idempotency-Key', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onCreate = jest.fn<void, [CreateConnectionRequestDTO, string | null]>();
		server.use(
			...connectorReadHandlers([]),
			rest.post(CONNECTIONS_URL, async (req, res, ctx) => {
				onCreate(await req.json(), req.headers.get('Idempotency-Key'));
				return res(ctx.json(EXISTING_DETAIL));
			}),
		);

		render(<AIConnectors />);

		const connect = await screen.findByTestId('connect-datadog-button');
		await waitFor(() => expect(connect).not.toHaveAttribute('aria-busy'));
		await user.click(connect);
		await user.click(await screen.findByTestId('connector-cred-api_key-field'));
		await user.paste('dd-api-key');
		await user.click(screen.getByTestId('connector-cred-app_key-field'));
		await user.paste('dd-app-key');
		const submit = screen.getByTestId('connect-connector-submit');
		await waitFor(() =>
			expect(submit).not.toHaveAttribute('aria-disabled', 'true'),
		);
		await user.click(submit);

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

		render(<AIConnectors />);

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

	it('opens the connection drawer from the connection URL param', async () => {
		render(<AIConnectors />, undefined, {
			initialRoute: '/settings/ai-connectors?connection=conn-dd-1',
		});

		await expect(
			screen.findByTestId('masked-cred-api_key'),
		).resolves.toHaveTextContent('••••1234');
	});
});
