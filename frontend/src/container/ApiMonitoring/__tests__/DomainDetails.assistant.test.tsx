import type { ContextNodeDTO } from '@signozhq/noz-client';
import ROUTES from 'constants/routes';
import { snapshot } from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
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

function openNodes(): ContextNodeDTO[] | undefined {
	return snapshot().activePaths?.[0].nodes;
}

describe('DomainDetails — assistant context', () => {
	it('sends the grouping of the endpoint list', async () => {
		renderDrawer({
			selectedView: VIEWS.ALL_ENDPOINTS,
			groupBy: ['service.name'],
		});

		await waitFor(() =>
			expect(openNodes()).toMatchObject([
				{
					target: DOMAIN,
					state: {
						dataViews: [
							{ key: 'endpoint_list', groupBy: [{ name: 'service.name' }] },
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
			expect(openNodes()).toMatchObject([
				{ target: DOMAIN },
				{
					target: { kind: 'endpoint', resourceId: '/v1/charges' },
					state: { dataViews: [{ key: 'endpoint_stats' }] },
				},
			]),
		);
	});

	it('sends the list filter the top errors ran with, and whether errors without a message are left out', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderDrawer({ selectedView: VIEWS.TOP_ERRORS });

		await user.click(
			await screen.findByTestId('top-errors-status-message-toggle'),
		);

		await waitFor(() =>
			expect(openNodes()).toMatchObject([
				{
					target: DOMAIN,
					state: {
						dataViews: [
							{
								key: 'top_error_list',
								filter: {
									expression:
										"kind_string = 'Client' AND http_host = 'api.stripe.com' AND (service.name = 'checkout')",
								},
								settings: [{ name: 'status_message_exists', value: false }],
							},
						],
					},
				},
			]),
		);
	});
});
