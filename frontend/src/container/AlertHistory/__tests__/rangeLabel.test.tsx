import ROUTES from 'constants/routes';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import { holdResponse } from 'tests/holdResponse';
import { render, screen } from 'tests/test-utils';

import StatsCard from '../Statistics/StatsCard/StatsCard';
import GraphWrapper from '../Timeline/GraphWrapper/GraphWrapper';

const DAY = 24 * 60 * 60 * 1000;
const START = 1_700_000_000_000;
const CUSTOM_RANGE_ROUTE = `${ROUTES.ALERT_HISTORY}?ruleId=1&startTime=${START}&endTime=${START + 2 * DAY}`;

const overallStatus = holdResponse();

afterAll(() => overallStatus.release());

const renderAtCustomRange = (ui: JSX.Element): void => {
	render(ui, undefined, { initialRoute: CUSTOM_RANGE_ROUTE });
};

describe('alert history range label on a custom range', () => {
	beforeEach(() => {
		server.use(
			rest.get(
				'http://localhost/api/v2/rules/:id/history/overall_status',
				async (_req, res, ctx) => {
					await overallStatus.held;
					return res(ctx.status(200), ctx.json({ status: 'success', data: [] }));
				},
			),
		);
	});

	it('names the range length in the graph title', () => {
		renderAtCustomRange(<GraphWrapper totalCurrentTriggers={38} />);

		expect(screen.getByTestId('timeline-graph-title')).toHaveTextContent(
			/^38 triggers in 2d$/,
		);
	});

	it('compares against the previous range of the same length', () => {
		renderAtCustomRange(
			<StatsCard
				title="Total Triggered"
				totalCurrentCount={30}
				totalPastCount={20}
			/>,
		);

		expect(screen.getByTestId('stats-card-change')).toHaveTextContent(
			/^50% vs Last 2 days$/,
		);
	});
});
