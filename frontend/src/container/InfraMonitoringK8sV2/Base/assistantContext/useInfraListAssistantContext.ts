import type { ContextSettingDTO } from '@signozhq/noz-client';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import {
	toViewFilter,
	toViewSort,
} from 'container/AIAssistant/pageContext/utils/listViews';

import { toListDataView } from './toListDataView';
import type { UseInfraListAssistantContextArgs } from './types';

/** Adds the open resource list: its filters, grouping, sort and page; no rows. */
export function useInfraListAssistantContext({
	entity,
	filterExpression,
	statusFilter,
	podStatusFilter,
	nodeReadinessFilter,
	containerStatusFilter,
	groupBy,
	orderBy,
	page,
	pageSize,
}: UseInfraListAssistantContextArgs): void {
	useAssistantContext({
		state: () => {
			const settings: ContextSettingDTO[] = [
				{ name: 'host_status', value: statusFilter },
				{ name: 'pod_status', value: podStatusFilter },
				{ name: 'node_readiness', value: nodeReadinessFilter },
				{ name: 'container_status', value: containerStatusFilter },
			].filter(({ value }) => value.length > 0);
			return {
				dataViews: [
					{
						...toListDataView(entity),
						filter: toViewFilter(filterExpression),
						groupBy: groupBy.map((name) => ({ name })),
						sort: orderBy ? toViewSort(orderBy.columnName, orderBy.order) : undefined,
						pagination: { page, pageSize },
						settings,
					},
				],
			};
		},
	});
}
