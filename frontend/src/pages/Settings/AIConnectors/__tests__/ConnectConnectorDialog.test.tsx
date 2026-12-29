import { setAIBackendUrl } from 'api/AIAPIInstance';
import { ConnectorAuthModeDTO } from 'api/ai-assistant/connectors.types';
import { rest, server } from 'mocks-server/server';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import ConnectConnectorDialog from '../components/ConnectConnectorDialog/ConnectConnectorDialog';
import { AIConnectorEvents } from '../events';
import {
	AI_BACKEND_URL,
	CONNECTIONS_URL,
	DATADOG_CATALOG_ENTRY,
	eventCalls,
} from './fixtures';

describe('ConnectConnectorDialog', () => {
	beforeAll(() => setAIBackendUrl(AI_BACKEND_URL));
	afterAll(() => setAIBackendUrl(null));

	it('logs a failed connect as unknown when the error has no code', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		server.use(
			rest.post(CONNECTIONS_URL, (_req, res) => res.networkError('offline')),
		);

		render(
			<ConnectConnectorDialog
				entry={DATADOG_CATALOG_ENTRY}
				onClose={jest.fn()}
				onCreated={jest.fn()}
			/>,
		);

		await user.click(await screen.findByTestId('connector-cred-api_key-field'));
		await user.paste('dd-api-key');
		await user.click(screen.getByTestId('connector-cred-app_key-field'));
		await user.paste('dd-app-key');
		await user.click(screen.getByTestId('connect-connector-submit'));

		await waitFor(() =>
			expect(eventCalls(AIConnectorEvents.ConnectFailed)).toStrictEqual([
				[
					AIConnectorEvents.ConnectFailed,
					{
						connectorKey: 'datadog',
						authMode: ConnectorAuthModeDTO.api_app_key,
						providerSite: 'us1',
						errorCode: 'unknown',
					},
				],
			]),
		);
	});
});
