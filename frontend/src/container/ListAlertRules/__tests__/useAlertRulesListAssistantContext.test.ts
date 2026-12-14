import {
	type DataViewDTO,
	KnownAssistantSurfaceDTO,
} from '@signozhq/noz-client';
import {
	RuletypesListOrderDTO,
	RuletypesListSortDTO,
} from 'api/generated/services/sigNoz.schemas';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { renderHook } from 'tests/test-utils';

import type { RuleListFilter } from '../types';
import { useAlertRulesListAssistantContext } from '../useAlertRulesListAssistantContext';

const CPU = "name CONTAINS 'cpu'";

function ruleListView(): DataViewDTO | undefined {
	return snapshotAssistantContext({
		surface: KnownAssistantSurfaceDTO.alertrulelist,
		activeViewPath: [],
	})?.state?.dataViews?.[0];
}

describe('useAlertRulesListAssistantContext', () => {
	it('sends the applied filter, status chips, sort, page and the saved view', () => {
		const filter: RuleListFilter = {
			query: CPU,
			states: ['firing'],
			sort: RuletypesListSortDTO.name,
			order: RuletypesListOrderDTO.asc,
		};
		renderHook(() =>
			useAlertRulesListAssistantContext({
				filter,
				page: 2,
				limit: 25,
				views: {
					activeViewId: 'v1',
					activeView: { id: 'v1', name: 'Infra rules', filter },
					isCustomActive: true,
					isModified: true,
				},
			}),
		);

		expect(ruleListView()).toStrictEqual({
			key: 'alert_rule_list',
			shape: 'table',
			filter: { expression: CPU },
			sort: [{ field: { name: 'name' }, direction: 'asc' }],
			pagination: { page: 2, pageSize: 25 },
			settings: [{ name: 'states', value: ['firing'] }],
			savedView: { id: 'v1', name: 'Infra rules', dirty: true },
		});
	});

	it('sends no filter, chips or saved view on a built-in view', () => {
		const filter: RuleListFilter = {
			query: '',
			states: [],
			sort: RuletypesListSortDTO.state,
			order: RuletypesListOrderDTO.desc,
		};
		renderHook(() =>
			useAlertRulesListAssistantContext({
				filter,
				page: 1,
				limit: 10,
				views: {
					activeViewId: 'all',
					activeView: { id: 'all', name: 'All rules', filter },
					isCustomActive: false,
					isModified: false,
				},
			}),
		);

		expect(ruleListView()).toStrictEqual({
			key: 'alert_rule_list',
			shape: 'table',
			sort: [{ field: { name: 'state' }, direction: 'desc' }],
			pagination: { page: 1, pageSize: 10 },
		});
	});

	it('names Recently viewed and sends no sort, since it keeps visit order', () => {
		const filter: RuleListFilter = {
			query: '',
			states: [],
			sort: RuletypesListSortDTO.name,
			order: RuletypesListOrderDTO.asc,
		};
		renderHook(() =>
			useAlertRulesListAssistantContext({
				filter,
				page: 1,
				limit: 10,
				views: {
					activeViewId: 'recent',
					activeView: undefined,
					isCustomActive: false,
					isModified: false,
				},
			}),
		);

		expect(ruleListView()).toStrictEqual({
			key: 'alert_rule_list',
			shape: 'table',
			pagination: { page: 1, pageSize: 10 },
			settings: [{ name: 'view', value: 'recent' }],
		});
	});
});
