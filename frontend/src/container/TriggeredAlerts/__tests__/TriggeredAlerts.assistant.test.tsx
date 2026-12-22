import ROUTES from 'constants/routes';
import { firstDataView } from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import { waitFor } from 'tests/test-utils';

import { TRIGGERED_ALERTS_PARAMS } from '../hooks';
import { renderTriggeredAlerts } from './_helpers';

describe('TriggeredAlerts — assistant context', () => {
	it('adds the alert table with the label filter and grouping from the url', async () => {
		const filters = encodeURIComponent(JSON.stringify(['severity:critical']));
		const groupBy = encodeURIComponent(JSON.stringify(['severity']));
		renderTriggeredAlerts({
			initialRoute: `${ROUTES.LIST_ALL_ALERT}?tab=TriggeredAlerts&${TRIGGERED_ALERTS_PARAMS.FILTERS}=${filters}&${TRIGGERED_ALERTS_PARAMS.GROUP_BY}=${groupBy}`,
		});
		await waitFor(() =>
			expect(firstDataView()).toMatchObject({
				key: 'triggered_alert_list',
				filter: { expression: "severity = 'critical'" },
				groupBy: [{ name: 'severity' }],
			}),
		);
	});
});
