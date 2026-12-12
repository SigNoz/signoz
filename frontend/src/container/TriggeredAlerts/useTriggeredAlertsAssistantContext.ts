import { DataShapeDTO, KnownDataViewKeyDTO } from '@signozhq/noz-client';
import { toSortDirection } from 'container/AIAssistant/pageContext/utils/listViews';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import type { SortState } from 'components/TanStackTableView/types';

import { DEFAULT_ALERT_SORT } from './utils';

interface TriggeredAlertsAssistantContext {
	/** The search that ran, after the debounce. */
	search: string;
	/** `key:value` pairs: one key matches any of its values, different keys must all match. */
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
	const valuesByKey = new Map<string, string[]>();
	(labelFilters ?? []).forEach((labelFilter) => {
		const parts = labelFilter.split(':').map((part) => part.trim());
		if (parts.length === 2) {
			const [key, value] = parts;
			valuesByKey.set(key, [...(valuesByKey.get(key) ?? []), value]);
		}
	});
	const clauses = [...valuesByKey].map(([key, values]) =>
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
}: TriggeredAlertsAssistantContext): void {
	useAssistantContext({
		state: () => {
			const filter = toLabelFilter(labelFilters);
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
					},
				],
			};
		},
	});
}
