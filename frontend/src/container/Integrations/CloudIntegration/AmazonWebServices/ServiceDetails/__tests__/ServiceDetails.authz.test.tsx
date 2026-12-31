import { buildCloudIntegrationUpdatePermission } from 'lib/authz/hooks/useAuthZ/permissions/cloud-integration.permissions';
import { setupAuthzDeny } from 'lib/authz/utils/authz-test-utils';
import { rest, server } from 'mocks-server/server';
import {
	NO_DELAY_USER_EVENT,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import {
	accountsResponse,
	buildServiceDetailsResponse,
	CLOUD_ACCOUNT_ID,
	initialBuckets,
} from '../../__tests__/mockData';
import { renderServiceDetails } from '../../__tests__/utils';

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

describe('ServiceDetails — authz', () => {
	afterEach(() => {
		server.resetHandlers();
	});

	it('lets the switches change but locks Save when update is denied', async () => {
		let updateCalls = 0;
		server.use(
			setupAuthzDeny(buildCloudIntegrationUpdatePermission(CLOUD_ACCOUNT_ID)),
			rest.get(`${API}/accounts`, (_, res, ctx) =>
				res(ctx.json(accountsResponse)),
			),
			rest.get(`${API}/accounts/:id/services/:serviceId`, (req, res, ctx) =>
				res(
					ctx.json(
						buildServiceDetailsResponse(
							req.params.serviceId as string,
							initialBuckets,
						),
					),
				),
			),
			rest.put(`${API}/accounts/:id/services/:serviceId`, (_, res, ctx) => {
				updateCalls += 1;
				return res(ctx.status(204));
			}),
		);
		const user = userEvent.setup(NO_DELAY_USER_EVENT);

		renderServiceDetails();

		await waitFor(() =>
			expect(screen.getByTestId('cloud-service-logs-switch')).toHaveAttribute(
				'aria-checked',
				'true',
			),
		);
		await user.click(screen.getByTestId('cloud-service-logs-switch'));
		const save = await screen.findByTestId('cloud-service-save-btn');
		await user.hover(save);

		await expect(
			screen.findByText(
				`is not authorized to perform update:cloud-integration:${CLOUD_ACCOUNT_ID}`,
				{ exact: false },
			),
		).resolves.toBeInTheDocument();
		expect(save).toHaveAttribute('aria-disabled', 'true');

		await user.click(save);

		expect(updateCalls).toBe(0);
	});
});
