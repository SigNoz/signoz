import { DataShapeDTO, KnownDataViewKeyDTO } from '@signozhq/noz-client';
import {
	toViewSort,
	toViewFilter,
} from 'container/AIAssistant/pageContext/utils/listViews';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import type { SortState } from 'components/TanStackTableView/types';

import { DEFAULT_ALERT_SORT } from './constants';
import { toLabelFilterExpression } from './utils';

interface UseTriggeredAlertsAssistantContextArgs {
	/** The search that ran, after the debounce. */
	search: string;
	labelFilters: string[];
	groupBy: string[];
	orderBy: SortState | null;
	page: number;
	pageSize: number;
}

/** Adds the triggered alert table: its search, label filter, grouping, sort and page; no rows. */
export function useTriggeredAlertsAssistantContext({
	search,
	labelFilters,
	groupBy,
	orderBy,
	page,
	pageSize,
}: UseTriggeredAlertsAssistantContextArgs): void {
	useAssistantContext({
		state: () => {
			const filter = toLabelFilterExpression(labelFilters);
			// The table shows no rows when every selected filter is malformed.
			const isEveryFilterInvalid = labelFilters.length > 0 && !filter;
			const sort = orderBy ?? DEFAULT_ALERT_SORT;
			return {
				dataViews: [
					{
						key: KnownDataViewKeyDTO.triggered_alert_list,
						shape: DataShapeDTO.table,
						search: search || undefined,
						filter: toViewFilter(filter),
						groupBy: groupBy.map((name) => ({ name })),
						sort: toViewSort(sort.columnName, sort.order),
						pagination: { page, pageSize },
						settings: isEveryFilterInvalid
							? [{ name: 'invalid_label_filters', value: labelFilters }]
							: undefined,
					},
				],
			};
		},
	});
}
