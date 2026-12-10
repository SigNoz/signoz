import { KnownAssistantSurfaceDTO } from '@signozhq/noz-client';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { waitFor } from 'tests/test-utils';

import { TRIGGERED_ALERTS_PARAMS } from '../hooks';
import { renderTriggeredAlerts } from './_helpers';

describe('TriggeredAlerts — assistant context', () => {
	it('adds the alert table with the label filter and grouping from the url', async () => {
		const filters = encodeURIComponent(JSON.stringify(['severity:critical']));
		const groupBy = encodeURIComponent(JSON.stringify(['severity']));
		renderTriggeredAlerts({
			initialRoute: `/alerts?tab=TriggeredAlerts&${TRIGGERED_ALERTS_PARAMS.FILTERS}=${filters}&${TRIGGERED_ALERTS_PARAMS.GROUP_BY}=${groupBy}`,
		});
		await waitFor(() =>
			expect(
				snapshotAssistantContext({
					surface: KnownAssistantSurfaceDTO.alerttriggered,
					activeViewPath: [],
				})?.state?.dataViews?.[0],
			).toMatchObject({
				key: 'triggered_alert_list',
				filter: { expression: "severity = 'critical'" },
				groupBy: [{ name: 'severity' }],
			}),
		);
	});
});
