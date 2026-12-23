import {
	type ContextSettingDTO,
	DataShapeDTO,
	KnownDataSignalDTO,
} from '@signozhq/noz-client';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import {
	toViewFilter,
	toViewSort,
} from 'container/AIAssistant/pageContext/utils/listViews';

import { InfraMonitoringEntity } from '../../constants';
import type { OrderBySchemaType } from '../../schemas';
import { ENTITY_KINDS } from './constants';

interface UseInfraListAssistantContextArgs {
	entity: InfraMonitoringEntity;
	filterExpression: string;
	/** Hosts only: `active`, `inactive`, or empty for all. */
	statusFilter: string;
	podStatusFilter: string[];
	nodeReadinessFilter: string[];
	containerStatusFilter: string[];
	groupBy: string[];
	orderBy: OrderBySchemaType;
	page: number;
	pageSize: number;
}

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
						key: `${ENTITY_KINDS[entity]}_list`,
						shape: DataShapeDTO.table,
						signal: KnownDataSignalDTO.metrics,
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
