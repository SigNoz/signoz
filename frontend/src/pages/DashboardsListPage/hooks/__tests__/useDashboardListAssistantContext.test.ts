import {
	type DataViewDTO,
	KnownAssistantSurfaceDTO,
} from '@signozhq/noz-client';
import {
	DashboardtypesListOrderDTO,
	DashboardtypesListSortDTO,
} from 'api/generated/services/sigNoz.schemas';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { renderHook } from 'tests/test-utils';

import { RECENT_VIEW_ID } from '../../list.config';
import type { DashboardViewFilter } from '../../types';
import { useDashboardListAssistantContext } from '../useDashboardListAssistantContext';

const CPU = "name CONTAINS 'cpu'";

function dashboardListView(): DataViewDTO | undefined {
	return snapshotAssistantContext({
		surface: KnownAssistantSurfaceDTO.dashboardlist,
		activeViewPath: [],
	})?.state?.dataViews?.[0];
}

describe('useDashboardListAssistantContext', () => {
	it('sends the applied filter, sort, page and the saved view', () => {
		const filter: DashboardViewFilter = {
			query: CPU,
			sort: DashboardtypesListSortDTO.name,
			order: DashboardtypesListOrderDTO.asc,
		};
		renderHook(() =>
			useDashboardListAssistantContext({
				filter,
				page: 2,
				pageSize: 20,
				views: {
					activeViewId: 'v1',
					activeView: { id: 'v1', name: 'Infra boards', filter },
					isCustomActive: true,
					isModified: true,
					clientView: false,
				},
			}),
		);

		expect(dashboardListView()).toStrictEqual({
			key: 'dashboard_list',
			shape: 'table',
			filter: { expression: CPU },
			sort: [{ field: { name: 'name' }, direction: 'asc' }],
			pagination: { page: 2, pageSize: 20 },
			savedView: { id: 'v1', name: 'Infra boards', dirty: true },
		});
	});

	it('names a view that narrows the rows in the browser', () => {
		renderHook(() =>
			useDashboardListAssistantContext({
				filter: {
					query: '',
					sort: DashboardtypesListSortDTO.updated_at,
					order: DashboardtypesListOrderDTO.desc,
				},
				page: 1,
				pageSize: 200,
				views: {
					activeViewId: 'pinned',
					activeView: undefined,
					isCustomActive: false,
					isModified: false,
					clientView: true,
				},
			}),
		);

		expect(dashboardListView()).toStrictEqual({
			key: 'dashboard_list',
			shape: 'table',
			sort: [{ field: { name: 'updated_at' }, direction: 'desc' }],
			pagination: { page: 1, pageSize: 200 },
			settings: [{ name: 'view', value: 'pinned' }],
		});
	});

	it('sends no sort for recently viewed, which keeps visit order', () => {
		renderHook(() =>
			useDashboardListAssistantContext({
				filter: {
					query: '',
					sort: DashboardtypesListSortDTO.name,
					order: DashboardtypesListOrderDTO.asc,
				},
				page: 1,
				pageSize: 200,
				views: {
					activeViewId: RECENT_VIEW_ID,
					activeView: undefined,
					isCustomActive: false,
					isModified: false,
					clientView: true,
				},
			}),
		);

		expect(dashboardListView()).toStrictEqual({
			key: 'dashboard_list',
			shape: 'table',
			pagination: { page: 1, pageSize: 200 },
			settings: [{ name: 'view', value: 'recent' }],
		});
	});
});
