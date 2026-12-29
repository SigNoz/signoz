import { INTEGRATION_TYPES } from 'container/Integrations/constants';
import { buildCloudIntegrationDeletePermission } from 'lib/authz/hooks/useAuthZ/permissions/cloud-integration.permissions';
import {
	setupAuthzAdmin,
	setupAuthzDeny,
} from 'lib/authz/utils/authz-test-utils';
import { server } from 'mocks-server/server';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import RemoveIntegrationAccount from '../RemoveIntegrationAccount';

const ACCOUNT_ID = 'acc-aws-1';
const DISCONNECT = 'cloud-disconnect-account-btn';

function renderRemoveAccount(): void {
	render(
		<RemoveIntegrationAccount
			cloudProvider={INTEGRATION_TYPES.AWS}
			accountId={ACCOUNT_ID}
			onRemoveIntegrationAccountSuccess={jest.fn()}
		/>,
	);
}

describe('RemoveIntegrationAccount — authz', () => {
	afterEach(() => {
		server.resetHandlers();
	});

	it('opens the remove confirmation when delete is granted', async () => {
		server.use(setupAuthzAdmin());
		const user = userEvent.setup(NO_DELAY_USER_EVENT);

		renderRemoveAccount();

		await waitFor(() =>
			expect(screen.getByTestId(DISCONNECT)).not.toHaveAttribute(
				'aria-disabled',
				'true',
			),
		);
		await user.click(screen.getByTestId(DISCONNECT));

		await expect(
			screen.findByTestId('cloud-remove-account-confirm'),
		).resolves.toBeInTheDocument();
	});

	it('locks Disconnect when delete is denied', async () => {
		server.use(setupAuthzDeny(buildCloudIntegrationDeletePermission(ACCOUNT_ID)));
		const user = userEvent.setup(NO_DELAY_USER_EVENT);

		renderRemoveAccount();

		await waitFor(() =>
			expect(screen.getByTestId(DISCONNECT)).toHaveAttribute(
				'data-denied-permissions',
				buildCloudIntegrationDeletePermission(ACCOUNT_ID),
			),
		);
		expect(screen.getByTestId(DISCONNECT)).toHaveAttribute(
			'aria-disabled',
			'true',
		);

		await user.click(screen.getByTestId(DISCONNECT));

		expect(
			screen.queryByTestId('cloud-remove-account-confirm'),
		).not.toBeInTheDocument();
	});
});
