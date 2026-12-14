import { DataShapeDTO, KnownDataViewKeyDTO } from '@signozhq/noz-client';
import { groupLabelFilters } from 'components/Alerts/utils';
import { toSortDirection } from 'container/AIAssistant/pageContext/utils/listViews';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import type { SortState } from 'components/TanStackTableView/types';

import { DEFAULT_ALERT_SORT } from './utils';

interface UseTriggeredAlertsAssistantContextArgs {
	/** The search that ran, after the debounce. */
	search: string;
	/** `key:value` pairs, matched case-insensitively: one key matches any of its values, different keys must all match. */
	labelFilters: string[] | null;
	groupBy: string[];
	orderBy: SortState | null;
	page: number;
	limit: number;
}

function quote(value: string): string {
	return `'${value.replace(/'/g, "\\'")}'`;
}

function toLabelFilter(labelFilters: string[] | null): string | undefined {
	const clauses = [...groupLabelFilters(labelFilters ?? [])].map(
		([key, values]) =>
			values.length === 1
				? `${key} = ${quote(values[0])}`
				: `${key} IN [${values.map(quote).join(', ')}]`,
	);
	return clauses.length ? clauses.join(' AND ') : undefined;
}

/** Adds the triggered alert table: its search, label filter, grouping, sort and page; no rows. */
export function useTriggeredAlertsAssistantContext({
	search,
	labelFilters,
	groupBy,
	orderBy,
	page,
	limit,
}: UseTriggeredAlertsAssistantContextArgs): void {
	useAssistantContext({
		state: () => {
			const filter = toLabelFilter(labelFilters);
			// The table shows no rows when every selected filter is malformed.
			const matchesNone = !!labelFilters?.length && !filter;
			const sort = orderBy ?? DEFAULT_ALERT_SORT;
			return {
				dataViews: [
					{
						key: KnownDataViewKeyDTO.triggered_alert_list,
						shape: DataShapeDTO.table,
						search: search || undefined,
						filter: filter ? { expression: filter } : undefined,
						groupBy: groupBy.length ? groupBy.map((name) => ({ name })) : undefined,
						sort: [
							{
								field: { name: sort.columnName },
								direction: toSortDirection(sort.order),
							},
						],
						pagination: { page, pageSize: limit },
						settings: matchesNone
							? [{ name: 'invalid_label_filters', value: labelFilters }]
							: undefined,
					},
				],
			};
		},
	});
}
