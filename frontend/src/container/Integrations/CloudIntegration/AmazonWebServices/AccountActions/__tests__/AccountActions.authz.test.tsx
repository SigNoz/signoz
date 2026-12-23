import { ListAccounts200 } from 'api/generated/services/sigNoz.schemas';
import { IntegrationType } from 'container/Integrations/types';
import { CloudIntegrationCreatePermission } from 'lib/authz/hooks/useAuthZ/permissions/cloud-integration.permissions';
import {
	setupAuthzAdmin,
	setupAuthzDeny,
} from 'lib/authz/utils/authz-test-utils';
import { rest, server } from 'mocks-server/server';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import { accountsResponse, CLOUD_ACCOUNT_ID } from '../../__tests__/mockData';
import AccountActions from '../AccountActions';

const API = 'http://localhost/api/v1/cloud_integrations/aws';

const noAccountsResponse: ListAccounts200 = {
	status: 'success',
	data: { accounts: [] },
};

function useCloudHandlers(accounts: ListAccounts200): void {
	server.use(
		rest.get(`${API}/accounts`, (_, res, ctx) => res(ctx.json(accounts))),
		rest.get(`${API}/credentials`, (_, res, ctx) =>
			res(ctx.json({ status: 'success', data: {} })),
		),
	);
}

function renderAccountActions(initialRoute = '/integrations/aws'): void {
	render(<AccountActions type={IntegrationType.AWS_SERVICES} />, undefined, {
		initialRoute,
	});
}

describe('AccountActions — authz', () => {
	afterEach(() => {
		server.resetHandlers();
	});

	it('opens the setup modal from Integrate Now when create is granted', async () => {
		server.use(setupAuthzAdmin());
		useCloudHandlers(noAccountsResponse);
		const user = userEvent.setup(NO_DELAY_USER_EVENT);

		renderAccountActions();

		const integrateNow = await screen.findByTestId('cloud-integrate-now-btn');
		await waitFor(() =>
			expect(integrateNow).not.toHaveAttribute('aria-busy', 'true'),
		);
		await user.click(integrateNow);

		await expect(
			screen.findByTestId('aws-cancel-btn'),
		).resolves.toBeInTheDocument();
	});

	it('locks Integrate Now when create is denied', async () => {
		server.use(setupAuthzDeny(CloudIntegrationCreatePermission));
		useCloudHandlers(noAccountsResponse);

		renderAccountActions();

		await waitFor(() =>
			expect(screen.getByTestId('cloud-integrate-now-btn')).toHaveAttribute(
				'data-denied-permissions',
				CloudIntegrationCreatePermission,
			),
		);
		expect(screen.getByTestId('cloud-integrate-now-btn')).toHaveAttribute(
			'aria-disabled',
			'true',
		);
	});

	it('locks Add New Account but not Edit Account when create is denied', async () => {
		server.use(setupAuthzDeny(CloudIntegrationCreatePermission));
		useCloudHandlers(accountsResponse);

		renderAccountActions(`/integrations/aws?cloudAccountId=${CLOUD_ACCOUNT_ID}`);

		await waitFor(() =>
			expect(screen.getByTestId('cloud-add-account-btn')).toHaveAttribute(
				'data-denied-permissions',
				CloudIntegrationCreatePermission,
			),
		);
		expect(screen.getByTestId('cloud-add-account-btn')).toHaveAttribute(
			'aria-disabled',
			'true',
		);
		expect(screen.getByTestId('cloud-edit-account-btn')).not.toHaveAttribute(
			'aria-disabled',
			'true',
		);
	});
});
