import ROUTES from 'constants/routes';
import { server } from 'mocks-server/server';
import { rest } from 'msw';
import { render, waitFor } from 'tests/test-utils';

import TimelineTable, { ALERT_HISTORY_EXPRESSION_KEY } from '../Table';
import { computeCursorForPage } from '../useTimelineTableCursor';

const CRITICAL = "severity = 'critical'";

describe('TimelineTable opened from a link', () => {
	it('keeps the page when the link also carries a filter', async () => {
		const requests: URLSearchParams[] = [];
		server.use(
			rest.get('*/api/v2/rules/1/history/timeline', (req, res, ctx) => {
				requests.push(req.url.searchParams);
				return res(
					ctx.status(200),
					ctx.json({ status: 'success', data: { items: [], total: 100 } }),
				);
			}),
		);

		render(<TimelineTable />, undefined, {
			initialRoute: `${ROUTES.ALERT_HISTORY}?ruleId=1&page=3&${ALERT_HISTORY_EXPRESSION_KEY}=${encodeURIComponent(CRITICAL)}`,
		});

		await waitFor(() => expect(requests).toHaveLength(1));
		expect(requests[0].get('filterExpression')).toBe(CRITICAL);
		expect(requests[0].get('cursor')).toBe(computeCursorForPage(3));
		expect(new URLSearchParams(window.location.search).get('page')).toBe('3');
	});
});
