import { DataShapeDTO, KnownDataViewKeyDTO } from '@signozhq/noz-client';
import {
	toListSavedView,
	toSortDirection,
} from 'container/AIAssistant/pageContext/utils/listViews';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';

import { RECENT_VIEW_ID } from '../list.config';
import type { DashboardViewFilter } from '../types';
import type { UseActiveViewResult } from './useActiveView';

interface UseDashboardListAssistantContextArgs {
	/** The applied filter, not the draft in the search box. */
	filter: DashboardViewFilter;
	page: number;
	pageSize: number;
	views: Pick<
		UseActiveViewResult,
		'activeViewId' | 'activeView' | 'isCustomActive' | 'isModified' | 'clientView'
	>;
}

/** Adds the dashboard table: its filter, sort, page and view; no rows. */
export function useDashboardListAssistantContext({
	filter,
	page,
	pageSize,
	views,
}: UseDashboardListAssistantContextArgs): void {
	useAssistantContext({
		state: () => ({
			dataViews: [
				{
					key: KnownDataViewKeyDTO.dashboard_list,
					shape: DataShapeDTO.table,
					filter: filter.query ? { expression: filter.query } : undefined,
					// Recently viewed keeps visit order, whatever the sort controls say.
					sort:
						views.activeViewId === RECENT_VIEW_ID
							? undefined
							: [
									{
										field: { name: filter.sort },
										direction: toSortDirection(filter.order),
									},
								],
					pagination: { page, pageSize },
					// Pinned and recent narrow the rows in the browser, so no filter shows it.
					settings: views.clientView
						? [{ name: 'view', value: views.activeViewId }]
						: undefined,
					savedView: toListSavedView(views),
				},
			],
		}),
	});
}
