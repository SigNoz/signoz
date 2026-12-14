import { setAIBackendUrl } from 'api/AIAPIInstance';
import {
	AIConnectorCreatePermission,
	AIConnectorListPermission,
	buildAIConnectorReadPermission,
	buildAIConnectorUpdatePermission,
} from 'lib/authz/hooks/useAuthZ/permissions/ai-connector.permissions';
import {
	setupAuthzAllow,
	setupAuthzDeny,
	setupAuthzDenyAll,
} from 'lib/authz/utils/authz-test-utils';
import { rest, server } from 'mocks-server/server';
import { render, screen, waitFor } from 'tests/test-utils';

import AIConnectors from '..';
import {
	AI_BACKEND_URL,
	CONNECTION_ID,
	CONNECTION_URL,
	EXISTING_DETAIL,
	connectorReadHandlers,
} from './fixtures';

const DENIED_TEXT = /is not authorized to perform/i;
const READ = buildAIConnectorReadPermission(CONNECTION_ID);
const UPDATE = buildAIConnectorUpdatePermission(CONNECTION_ID);

const CONNECT_BUTTON = 'connect-datadog-button';
const TEST_BUTTON = `connector-test-button-${CONNECTION_ID}`;
const REFRESH_BUTTON = `connector-refresh-button-${CONNECTION_ID}`;
const MANAGE_BUTTON = `connector-manage-button-${CONNECTION_ID}`;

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

describe('AIConnectors - AuthZ', () => {
	beforeAll(() => setAIBackendUrl(AI_BACKEND_URL));
	afterAll(() => setAIBackendUrl(null));

	beforeEach(() => {
		server.use(...connectorReadHandlers());
	});

	afterEach(() => {
		server.resetHandlers();
	});

	it('replaces the page with the denial when list is denied', async () => {
		server.use(setupAuthzDenyAll());

		render(<AIConnectors />);

		await expect(screen.findByText(DENIED_TEXT)).resolves.toBeInTheDocument();
		expect(
			screen.queryByTestId('ai-connectors-settings'),
		).not.toBeInTheDocument();
	});

	it('locks the button that opens a connection the user cannot read', async () => {
		server.use(setupAuthzAllow(AIConnectorListPermission));

		render(<AIConnectors />);

		await screen.findByTestId(MANAGE_BUTTON);
		await expectLocked(MANAGE_BUTTON);
	});

	it('shows the denial, not the details, when a link opens a connection the user cannot read', async () => {
		const onDetail = jest.fn();
		server.use(
			setupAuthzAllow(AIConnectorListPermission),
			rest.get(CONNECTION_URL, (_req, res, ctx) => {
				onDetail();
				return res(ctx.json(EXISTING_DETAIL));
			}),
		);

		render(<AIConnectors />, undefined, {
			initialRoute: `/settings/ai-connectors?connection=${CONNECTION_ID}`,
		});

		await expect(
			screen.findByTestId('permission-denied-callout'),
		).resolves.toBeInTheDocument();
		expect(
			screen.queryByTestId('connector-tools-section'),
		).not.toBeInTheDocument();
		expect(onDetail).not.toHaveBeenCalled();
	});

	it('locks connect, test and refresh for a user who can only list and read', async () => {
		server.use(setupAuthzAllow(AIConnectorListPermission, READ));

		render(<AIConnectors />);

		await screen.findByTestId(MANAGE_BUTTON);
		await expectOpen(MANAGE_BUTTON);
		await expectLocked(TEST_BUTTON);
		await expectLocked(REFRESH_BUTTON);
		await expectLocked(CONNECT_BUTTON);
		expect(screen.getByTestId(MANAGE_BUTTON)).toHaveTextContent('View');
	});

	it('opens test, refresh and Configure on the one connection a user can update', async () => {
		server.use(setupAuthzAllow(AIConnectorListPermission, READ, UPDATE));

		render(<AIConnectors />);

		await screen.findByTestId(TEST_BUTTON);
		await expectOpen(TEST_BUTTON);
		await expectOpen(REFRESH_BUTTON);
		await expectLocked(CONNECT_BUTTON);
		await waitFor(() =>
			expect(screen.getByTestId(MANAGE_BUTTON)).toHaveTextContent('Configure'),
		);
	});

	it('locks only connect when create is denied', async () => {
		server.use(setupAuthzDeny(AIConnectorCreatePermission));

		render(<AIConnectors />);

		await screen.findByTestId(TEST_BUTTON);
		await expectLocked(CONNECT_BUTTON);
		await expectOpen(TEST_BUTTON);
		await expectOpen(MANAGE_BUTTON);
	});
});
