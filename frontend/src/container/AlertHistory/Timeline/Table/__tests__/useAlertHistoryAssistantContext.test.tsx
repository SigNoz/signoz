import type { DataViewDTO } from '@signozhq/noz-client';
import ROUTES from 'constants/routes';
import { snapshot } from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import { TimelineFilter } from 'container/AlertHistory/types';
import { render } from 'tests/test-utils';

import TimelineTable, { ALERT_HISTORY_EXPRESSION_KEY } from '../Table';

const CRITICAL = "severity = 'critical'";

function historyView(): DataViewDTO | undefined {
	return snapshot().state?.dataViews?.[0];
}

function renderHistory(search: string): void {
	render(<TimelineTable />, undefined, {
		initialRoute: `${ROUTES.ALERT_HISTORY}?ruleId=1${search}`,
	});
}

describe('useAlertHistoryAssistantContext', () => {
	it('sends the history table with the filter that ran, the Fired tab and the order', () => {
		renderHistory(
			`&order=desc&timelineFilter=${TimelineFilter.FIRED}&${ALERT_HISTORY_EXPRESSION_KEY}=${encodeURIComponent(CRITICAL)}`,
		);

		expect(historyView()).toStrictEqual({
			key: 'alert_history',
			shape: 'table',
			filter: { expression: CRITICAL },
			sort: [{ field: { name: 'unixMilli' }, direction: 'desc' }],
			pagination: { page: 1, pageSize: 20 },
			settings: [{ name: 'state', value: 'firing' }],
		});
	});

	it('sends the page from the url', () => {
		renderHistory('&page=3');

		expect(historyView()?.pagination).toStrictEqual({ page: 3, pageSize: 20 });
	});

	it('sends the Resolved tab as inactive', () => {
		renderHistory(`&timelineFilter=${TimelineFilter.RESOLVED}`);

		expect(historyView()?.settings).toStrictEqual([
			{ name: 'state', value: 'inactive' },
		]);
	});

	it('sends only the default order and first page while no filter or tab narrows it', () => {
		renderHistory(`&timelineFilter=${TimelineFilter.ALL}`);

		expect(historyView()).toStrictEqual({
			key: 'alert_history',
			shape: 'table',
			sort: [{ field: { name: 'unixMilli' }, direction: 'asc' }],
			pagination: { page: 1, pageSize: 20 },
		});
	});
});
