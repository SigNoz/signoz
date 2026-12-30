import type { QueryRangeRequestV5 } from 'api/v5/v5';
import ROUTES from 'constants/routes';
import { snapshot } from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import { rest, server } from 'mocks-server/server';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import { VIEWS } from '../Explorer/Domains/DomainDetails/constants';
import DomainDetails from '../Explorer/Domains/DomainDetails/DomainDetails';
import type { ApiMonitoringParams } from '../queryParams';

jest.mock('container/TopNav/DateTimeSelectionV2', () => ({
	__esModule: true,
	default: (): null => null,
}));

jest.mock('container/WidgetCard/Card', () => ({
	__esModule: true,
	default: (): null => null,
}));

jest.mock('components/QueryBuilderV2/QueryV2/QuerySearch/QuerySearch', () => ({
	__esModule: true,
	default: (): null => null,
}));

const DOMAIN = { kind: 'domain', resourceId: 'api.stripe.com' };

function renderDrawer(params: ApiMonitoringParams): void {
	const apiMonitoringParams = encodeURIComponent(
		encodeURIComponent(JSON.stringify(params)),
	);
	render(
		<DomainDetails
			domainData={{ domainName: DOMAIN.resourceId }}
			handleClose={jest.fn()}
			selectedDomainIndex={0}
			setSelectedDomainIndex={jest.fn()}
			domainListLength={1}
			domainListFilterExpression="service.name = 'checkout'"
		/>,
		undefined,
		{
			initialRoute: `${ROUTES.API_MONITORING}?apiMonitoringParams=${apiMonitoringParams}`,
		},
	);
}

describe('DomainDetails — assistant context', () => {
	it('sends the filter and grouping the endpoint list ran with', async () => {
		renderDrawer({
			selectedView: VIEWS.ALL_ENDPOINTS,
			groupBy: ['service.name'],
		});

		await waitFor(() =>
			expect(snapshot().activePaths?.[0].nodes).toMatchObject([
				{
					target: DOMAIN,
					state: {
						dataViews: [
							{
								key: 'endpoint_list',
								filter: {
									expression:
										"http_host = 'api.stripe.com' AND kind_string = 'Client' AND http_url EXISTS",
								},
								groupBy: [{ name: 'http_url' }, { name: 'service.name' }],
							},
						],
					},
				},
			]),
		);
	});

	it('sends the endpoint whose stats are open', async () => {
		renderDrawer({
			selectedView: VIEWS.ENDPOINT_STATS,
			selectedEndPointName: '/v1/charges',
		});

		await waitFor(() =>
			expect(snapshot().activePaths?.[0].nodes).toMatchObject([
				{ target: DOMAIN },
				{
					target: { kind: 'endpoint', resourceId: '/v1/charges' },
					state: {
						dataViews: [
							{
								key: 'endpoint_stats',
								filter: {
									expression:
										"kind_string = 'Client' AND http_host = 'api.stripe.com' AND http_url = '/v1/charges'",
								},
							},
						],
					},
				},
			]),
		);
	});

	it('sends the filter and grouping the top errors ran with, following the status message toggle', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const requested: (string | undefined)[] = [];
		const requestedGroupBy: (string[] | undefined)[] = [];
		server.use(
			rest.post('*/api/v5/query_range', async (req, res, ctx) => {
				const { compositeQuery }: QueryRangeRequestV5 = await req.json();
				const [{ spec }] = compositeQuery.queries;
				requested.push('filter' in spec ? spec.filter?.expression : undefined);
				requestedGroupBy.push(
					'groupBy' in spec ? spec.groupBy?.map(({ name }) => name) : undefined,
				);
				return res(ctx.status(200), ctx.json({ data: { data: { results: [] } } }));
			}),
		);
		const openFilter = (): string | undefined =>
			snapshot().activePaths?.[0].nodes[0].state?.dataViews?.[0].filter
				?.expression;
		renderDrawer({ selectedView: VIEWS.TOP_ERRORS });

		const toggle = await screen.findByTestId('top-errors-status-message-toggle');
		expect(openFilter()).toBe(
			"kind_string = 'Client' AND http_url EXISTS AND http_host = 'api.stripe.com' AND has_error = true AND status_message EXISTS AND (service.name = 'checkout')",
		);

		await user.click(toggle);

		expect(openFilter()).toBe(
			"kind_string = 'Client' AND http_url EXISTS AND http_host = 'api.stripe.com' AND has_error = true AND (service.name = 'checkout')",
		);
		await waitFor(() => expect(requested.at(-1)).toBe(openFilter()));
		const groupBy =
			snapshot().activePaths?.[0].nodes[0].state?.dataViews?.[0].groupBy;
		expect(groupBy).toStrictEqual([
			{ name: 'http_url' },
			{ name: 'response_status_code' },
			{ name: 'status_message' },
		]);
		expect(requestedGroupBy.at(-1)).toStrictEqual(
			groupBy?.map(({ name }) => name),
		);
	});
});
