import {
	type DataViewDTO,
	KnownAssistantSurfaceDTO,
} from '@signozhq/noz-client';
import ROUTES from 'constants/routes';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { TimelineFilter } from 'container/AlertHistory/types';
import { render } from 'tests/test-utils';

import TimelineTable, { ALERT_HISTORY_EXPRESSION_KEY } from '../Table';
import { useAlertHistoryAssistantContext } from '../useAlertHistoryAssistantContext';

const CRITICAL = "severity = 'critical'";

function History({ filterExpression }: { filterExpression: string }): null {
	useAlertHistoryAssistantContext({ filterExpression });
	return null;
}

function historyView(): DataViewDTO | undefined {
	return snapshotAssistantContext({
		surface: KnownAssistantSurfaceDTO.alertruledetail,
		activeViewPath: [],
	})?.state?.dataViews?.[0];
}

function renderHistory(filterExpression: string, search: string): void {
	render(<History filterExpression={filterExpression} />, undefined, {
		initialRoute: `${ROUTES.ALERT_HISTORY}?ruleId=1${search}`,
	});
}

describe('useAlertHistoryAssistantContext', () => {
	it('sends the history table with the filter that ran, the Fired tab and the page', () => {
		renderHistory(CRITICAL, `&page=3&timelineFilter=${TimelineFilter.FIRED}`);

		expect(historyView()).toStrictEqual({
			key: 'alert_history',
			shape: 'table',
			filter: { expression: CRITICAL },
			pagination: { page: 3, pageSize: 20 },
			settings: [{ name: 'state', value: 'firing' }],
		});
	});

	it('sends the Resolved tab as inactive', () => {
		renderHistory('', `&timelineFilter=${TimelineFilter.RESOLVED}`);

		expect(historyView()?.settings).toStrictEqual([
			{ name: 'state', value: 'inactive' },
		]);
	});

	it('sends only the first page while no filter or tab narrows it', () => {
		renderHistory('', `&timelineFilter=${TimelineFilter.ALL}`);

		expect(historyView()).toStrictEqual({
			key: 'alert_history',
			shape: 'table',
			pagination: { page: 1, pageSize: 20 },
		});
	});

	it('is added by the timeline table with the filter it applied', () => {
		render(<TimelineTable />, undefined, {
			initialRoute: `${ROUTES.ALERT_HISTORY}?ruleId=1&${ALERT_HISTORY_EXPRESSION_KEY}=${encodeURIComponent(CRITICAL)}`,
		});

		expect(historyView()?.filter).toStrictEqual({ expression: CRITICAL });
	});
});
