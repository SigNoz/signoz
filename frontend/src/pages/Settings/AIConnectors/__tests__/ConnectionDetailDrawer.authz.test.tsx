import { setAIBackendUrl } from 'api/AIAPIInstance';
import {
	buildAIConnectorDeletePermission,
	buildAIConnectorUpdatePermission,
} from 'lib/authz/hooks/useAuthZ/permissions/ai-connector.permissions';
import { setupAuthzDeny } from 'lib/authz/utils/authz-test-utils';
import { server } from 'mocks-server/server';
import { render, screen, waitFor } from 'tests/test-utils';

import ConnectionDetailDrawer from '../components/ConnectionDetailDrawer/ConnectionDetailDrawer';
import {
	AI_BACKEND_URL,
	CATALOG_BY_KEY,
	CONNECTION_ID,
	connectorReadHandlers,
} from './fixtures';

const TEST_BUTTON = 'drawer-test-button';
const REFRESH_BUTTON = 'drawer-refresh-button';
const DELETE_BUTTON = 'drawer-delete-button';
const MASKED_CREDENTIAL = 'masked-cred-api_key';

const expectLocked = (testId: string): Promise<void> =>
	waitFor(() => {
		const element = screen.getByTestId(testId);
		expect(element).not.toHaveAttribute('aria-busy');
		expect(element).toHaveAttribute('aria-disabled', 'true');
	});

const expectOpen = (testId: string): Promise<void> =>
	waitFor(() => {
		const element = screen.getByTestId(testId);
		expect(element).not.toHaveAttribute('aria-busy');
		expect(element).not.toHaveAttribute('aria-disabled', 'true');
	});

function renderDrawer(): void {
	render(
		<ConnectionDetailDrawer
			connectionId={CONNECTION_ID}
			catalogByKey={CATALOG_BY_KEY}
			onClose={jest.fn()}
		/>,
	);
}

describe('ConnectionDetailDrawer - AuthZ', () => {
	beforeAll(() => setAIBackendUrl(AI_BACKEND_URL));
	afterAll(() => setAIBackendUrl(null));

	beforeEach(() => {
		server.use(...connectorReadHandlers());
	});

	afterEach(() => {
		server.resetHandlers();
	});

	it('hides credentials and locks test and refresh when update is denied', async () => {
		server.use(setupAuthzDeny(buildAIConnectorUpdatePermission(CONNECTION_ID)));

		renderDrawer();

		await screen.findByTestId('connector-tools-section');
		await expectOpen(DELETE_BUTTON);
		await expectLocked(TEST_BUTTON);
		await expectLocked(REFRESH_BUTTON);
		expect(screen.queryByTestId(MASKED_CREDENTIAL)).not.toBeInTheDocument();
	});

	it('locks only delete when delete is denied', async () => {
		server.use(setupAuthzDeny(buildAIConnectorDeletePermission(CONNECTION_ID)));

		renderDrawer();

		await expect(
			screen.findByTestId(MASKED_CREDENTIAL),
		).resolves.toBeInTheDocument();
		await expectLocked(DELETE_BUTTON);
		await expectOpen(TEST_BUTTON);
		await expectOpen(REFRESH_BUTTON);
	});
});
