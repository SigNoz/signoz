import { IntegrationType } from 'container/Integrations/types';
import { CloudIntegrationListPermission } from 'lib/authz/hooks/useAuthZ/permissions/cloud-integration.permissions';
import {
	AUTHZ_CHECK_URL,
	setupAuthzAdmin,
	setupAuthzDeny,
} from 'lib/authz/utils/authz-test-utils';
import { rest, server } from 'mocks-server/server';
import { render, screen } from 'tests/test-utils';

import CloudIntegration from '../CloudIntegration';

const ACCOUNTS_URL = 'http://localhost/api/v1/cloud_integrations/aws/accounts';
const SERVICES_URL = 'http://localhost/api/v1/cloud_integrations/aws/services';

function useCloudHandlers(): { accountCalls: () => number } {
	let accountCalls = 0;
	server.use(
		rest.get(ACCOUNTS_URL, (_, res, ctx) => {
			accountCalls += 1;
			return res(ctx.json({ status: 'success', data: { accounts: [] } }));
		}),
		rest.get(SERVICES_URL, (_, res, ctx) =>
			res(ctx.json({ status: 'success', data: { services: [] } })),
		),
	);
	return { accountCalls: (): number => accountCalls };
}

function renderCloudIntegration(): void {
	render(<CloudIntegration type={IntegrationType.AWS_SERVICES} />, undefined, {
		initialRoute: '/integrations/aws',
	});
}

describe('CloudIntegration — authz', () => {
	afterEach(() => {
		server.resetHandlers();
	});

	it('renders the account actions when list is granted', async () => {
		server.use(setupAuthzAdmin());
		useCloudHandlers();

		renderCloudIntegration();

		await expect(
			screen.findByTestId('cloud-integrate-now-btn'),
		).resolves.toBeInTheDocument();
		expect(
			screen.queryByTestId('permission-denied-callout'),
		).not.toBeInTheDocument();
	});

	it('shows a spinner under the header while list is being checked', async () => {
		server.use(
			rest.post(AUTHZ_CHECK_URL, (_, res, ctx) => res(ctx.delay('infinite'))),
		);
		const handlers = useCloudHandlers();

		renderCloudIntegration();

		await expect(
			screen.findByTestId('cloud-integration-guard-loading'),
		).resolves.toBeInTheDocument();
		expect(screen.getByTestId('cloud-header-breadcrumb')).toBeInTheDocument();
		expect(handlers.accountCalls()).toBe(0);
	});

	it('shows the denial under the header and lists no accounts when list is denied', async () => {
		server.use(setupAuthzDeny(CloudIntegrationListPermission));
		const handlers = useCloudHandlers();

		renderCloudIntegration();

		await expect(
			screen.findByTestId('permission-denied-callout'),
		).resolves.toHaveTextContent('list');
		expect(screen.getByTestId('cloud-header-breadcrumb')).toBeInTheDocument();
		expect(
			screen.queryByTestId('cloud-integrate-now-btn'),
		).not.toBeInTheDocument();
		expect(handlers.accountCalls()).toBe(0);
	});
});
