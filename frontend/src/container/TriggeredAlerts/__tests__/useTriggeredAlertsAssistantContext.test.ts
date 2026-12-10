import {
	type DataViewDTO,
	KnownAssistantSurfaceDTO,
} from '@signozhq/noz-client';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { renderHook } from 'tests/test-utils';

import { useTriggeredAlertsAssistantContext } from '../useTriggeredAlertsAssistantContext';

function triggeredView(): DataViewDTO | undefined {
	return snapshotAssistantContext({
		surface: KnownAssistantSurfaceDTO.alerttriggered,
		activeViewPath: [],
	})?.state?.dataViews?.[0];
}

describe('useTriggeredAlertsAssistantContext', () => {
	it('sends the applied search, label filter, grouping, sort and page', () => {
		renderHook(() =>
			useTriggeredAlertsAssistantContext({
				search: 'cpu',
				labelFilters: ['severity:critical', 'severity:warning', "team: o'brien "],
				groupBy: ['severity'],
				orderBy: { columnName: 'severity', order: 'desc' },
				page: 2,
				limit: 20,
			}),
		);

		expect(triggeredView()).toStrictEqual({
			key: 'triggered_alert_list',
			shape: 'table',
			search: 'cpu',
			filter: {
				expression: "severity IN ['critical', 'warning'] AND team = 'o\\'brien'",
			},
			groupBy: [{ name: 'severity' }],
			sort: [{ field: { name: 'severity' }, direction: 'desc' }],
			pagination: { page: 2, pageSize: 20 },
		});
	});

	it('sends the default duration sort and nothing else while no search, filter or grouping applies', () => {
		renderHook(() =>
			useTriggeredAlertsAssistantContext({
				search: '',
				labelFilters: null,
				groupBy: [],
				orderBy: null,
				page: 1,
				limit: 10,
			}),
		);

		expect(triggeredView()).toStrictEqual({
			key: 'triggered_alert_list',
			shape: 'table',
			sort: [{ field: { name: 'duration' }, direction: 'asc' }],
			pagination: { page: 1, pageSize: 10 },
		});
	});
});
