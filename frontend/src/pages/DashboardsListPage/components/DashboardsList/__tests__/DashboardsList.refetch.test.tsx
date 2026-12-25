import { rest } from 'msw';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { setupAuthzAdmin } from 'lib/authz/utils/authz-test-utils';
import { server } from 'mocks-server/server';
import { render, screen, waitFor } from 'tests/test-utils';

import DashboardsList from '../DashboardsList';

const DASHBOARD = {
	id: 'dash-1',
	createdBy: 'alex@example.com',
	tags: [],
	spec: { display: { name: 'Checkout latency' } },
};

function Page({ isOpen }: { isOpen: boolean }): JSX.Element {
	return (
		<NuqsTestingAdapter searchParams={{}} hasMemory>
			{isOpen && <DashboardsList />}
		</NuqsTestingAdapter>
	);
}

describe('DashboardsList - reopened', () => {
	it('shows the last rows while it asks for new ones', async () => {
		const onRequest = jest.fn();
		server.use(
			setupAuthzAdmin(),
			rest.get('*/api/v2/dashboard_views', (_req, res, ctx) =>
				res(ctx.json({ status: 'success', data: [] })),
			),
			rest.get('*/api/v2/users/me/dashboards', (_req, res, ctx) => {
				onRequest();
				return res(
					ctx.delay(onRequest.mock.calls.length > 1 ? 'infinite' : 0),
					ctx.json({
						status: 'success',
						data: { dashboards: [DASHBOARD], total: 1, tags: [] },
					}),
				);
			}),
		);

		const { rerender } = render(<Page isOpen />);
		await screen.findByTestId('dashboard-title-0');

		rerender(<Page isOpen={false} />);
		rerender(<Page isOpen />);

		await waitFor(() => expect(onRequest).toHaveBeenCalledTimes(2));
		expect(screen.getByTestId('dashboard-title-0')).toBeInTheDocument();
	});
});
