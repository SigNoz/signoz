import { KnownAssistantSurfaceDTO } from '@signozhq/noz-client';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { setupAuthzAdmin } from 'lib/authz/utils/authz-test-utils';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { render, screen } from 'tests/test-utils';

import DashboardsList from '../DashboardsList';

const LIST_URL = 'http://localhost/api/v2/users/me/dashboards';
const VIEWS_URL = 'http://localhost/api/v2/dashboard_views';
const CPU = "name CONTAINS 'cpu'";

describe('DashboardsList — assistant context', () => {
	afterEach(() => {
		server.resetHandlers();
	});

	it('adds the dashboard table with the filter and sort from the url', async () => {
		server.use(
			setupAuthzAdmin(),
			rest.get(VIEWS_URL, (_req, res, ctx) =>
				res(ctx.status(200), ctx.json({ status: 'success', data: [] })),
			),
			rest.get(LIST_URL, (_req, res, ctx) =>
				res(
					ctx.status(200),
					ctx.json({
						status: 'success',
						data: { dashboards: [], total: 0, tags: [] },
					}),
				),
			),
		);

		render(
			<NuqsTestingAdapter
				searchParams={{ query: CPU, sort: 'name', order: 'asc' }}
				hasMemory
			>
				<DashboardsList />
			</NuqsTestingAdapter>,
		);
		await screen.findByTestId('dashboards-list-search');

		expect(
			snapshotAssistantContext({
				surface: KnownAssistantSurfaceDTO.dashboardlist,
				activeViewPath: [],
			})?.state?.dataViews?.[0],
		).toMatchObject({
			key: 'dashboard_list',
			filter: { expression: CPU },
			sort: [{ field: { name: 'name' }, direction: 'asc' }],
		});
	});
});
