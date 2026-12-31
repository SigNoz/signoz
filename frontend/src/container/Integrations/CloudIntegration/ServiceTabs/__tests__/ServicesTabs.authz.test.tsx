import {
	ListAccounts200,
	ListAccountServicesMetadata200,
} from 'api/generated/services/sigNoz.schemas';
import { IntegrationType } from 'container/Integrations/types';
import { buildCloudIntegrationReadPermission } from 'lib/authz/hooks/useAuthZ/permissions/cloud-integration.permissions';
import {
	setupAuthzAdmin,
	setupAuthzDeny,
	setupAuthzDenyAll,
} from 'lib/authz/utils/authz-test-utils';
import { rest, server } from 'mocks-server/server';
import { render, screen } from 'tests/test-utils';

import {
	accountsResponse,
	buildServiceDetailsResponse,
	CLOUD_ACCOUNT_ID,
} from '../../AmazonWebServices/__tests__/mockData';
import ServicesTabs from '../ServicesTabs';

jest.mock('components/MarkdownRenderer/MarkdownRenderer', () => ({
	MarkdownRenderer: (): JSX.Element => <div data-testid="markdown-renderer" />,
}));
jest.mock(
	'container/Integrations/CloudIntegration/ServiceDashboards/ServiceDashboards',
	() => ({
		__esModule: true,
		default: (): JSX.Element => <div data-testid="service-dashboards" />,
	}),
);

const API = 'http://localhost/api/v1/cloud_integrations/aws';

const servicesResponse: ListAccountServicesMetadata200 = {
	status: 'success',
	data: {
		services: [{ id: 'ec2', title: 'EC2', icon: '', enabled: true }],
	},
};

const noAccountsResponse: ListAccounts200 = {
	status: 'success',
	data: { accounts: [] },
};

function useCloudHandlers(accounts: ListAccounts200 = accountsResponse): {
	accountServiceCalls: () => number;
} {
	let accountServiceCalls = 0;
	server.use(
		rest.get(`${API}/accounts`, (_, res, ctx) => res(ctx.json(accounts))),
		rest.get(`${API}/accounts/:id/services`, (_, res, ctx) => {
			accountServiceCalls += 1;
			return res(ctx.json(servicesResponse));
		}),
		rest.get(`${API}/accounts/:id/services/:serviceId`, (req, res, ctx) => {
			accountServiceCalls += 1;
			return res(
				ctx.json(buildServiceDetailsResponse(req.params.serviceId as string, {})),
			);
		}),
		rest.get(`${API}/services`, (_, res, ctx) => res(ctx.json(servicesResponse))),
		rest.get(`${API}/services/:serviceId`, (req, res, ctx) =>
			res(
				ctx.json(buildServiceDetailsResponse(req.params.serviceId as string, {})),
			),
		),
	);
	return { accountServiceCalls: (): number => accountServiceCalls };
}

function renderServicesTabs(initialRoute: string): void {
	render(<ServicesTabs type={IntegrationType.AWS_SERVICES} />, undefined, {
		initialRoute,
	});
}

describe('ServicesTabs — authz', () => {
	afterEach(() => {
		server.resetHandlers();
	});

	it("lists the account's services when read is granted", async () => {
		server.use(setupAuthzAdmin());
		useCloudHandlers();

		renderServicesTabs(`/integrations/aws?cloudAccountId=${CLOUD_ACCOUNT_ID}`);

		await expect(
			screen.findByTestId('cloud-service-item-ec2'),
		).resolves.toBeInTheDocument();
		expect(
			screen.queryByTestId('permission-denied-callout'),
		).not.toBeInTheDocument();
	});

	it('replaces both panes with the denial and keeps the account picker when read is denied', async () => {
		server.use(
			setupAuthzDeny(buildCloudIntegrationReadPermission(CLOUD_ACCOUNT_ID)),
		);
		const handlers = useCloudHandlers();

		renderServicesTabs(`/integrations/aws?cloudAccountId=${CLOUD_ACCOUNT_ID}`);

		await expect(
			screen.findByTestId('permission-denied-callout'),
		).resolves.toHaveTextContent('read');
		expect(screen.getByTestId('cloud-account-selector')).toBeInTheDocument();
		expect(
			screen.queryByTestId('cloud-service-item-ec2'),
		).not.toBeInTheDocument();
		expect(handlers.accountServiceCalls()).toBe(0);
	});

	it('shows the open catalog without a check when no account is connected', async () => {
		server.use(setupAuthzDenyAll());
		useCloudHandlers(noAccountsResponse);

		renderServicesTabs('/integrations/aws');

		await expect(
			screen.findByTestId('cloud-service-item-ec2'),
		).resolves.toBeInTheDocument();
		expect(
			screen.queryByTestId('permission-denied-callout'),
		).not.toBeInTheDocument();
	});
});
