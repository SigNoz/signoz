import {
	type ContextSettingDTO,
	DataShapeDTO,
	KnownDataSignalDTO,
} from '@signozhq/noz-client';
import { convertFiltersToExpression } from 'components/QueryBuilderV2/utils';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import {
	toViewFilter,
	toViewSort,
} from 'container/AIAssistant/pageContext/utils/listViews';
import type { Order, OrderBy } from 'types/api/errors/getAll';
import type { TagFilter } from 'types/api/queryBuilder/queryBuilderData';

interface UseExceptionsListAssistantContextArgs {
	filters: TagFilter | undefined;
	/** Column searches; the list matches any value that contains them. */
	exceptionType: string;
	serviceName: string;
	orderBy: OrderBy;
	order: Order;
	/** Rows skipped before the page. */
	offset: number;
	pageSize: number;
}

/** Adds the exception list: its filter, column searches, sort and page; no rows. */
export function useExceptionsListAssistantContext({
	filters,
	exceptionType,
	serviceName,
	orderBy,
	order,
	offset,
	pageSize,
}: UseExceptionsListAssistantContextArgs): void {
	useAssistantContext({
		state: () => {
			const settings: ContextSettingDTO[] = [
				{ name: 'exception_type_contains', value: exceptionType },
				{ name: 'service_name_contains', value: serviceName },
			].filter(({ value }) => value);
			return {
				dataViews: [
					{
						key: 'exception_list',
						shape: DataShapeDTO.table,
						signal: KnownDataSignalDTO.traces,
						filter: toViewFilter(
							filters && convertFiltersToExpression(filters).expression,
						),
						sort: toViewSort(orderBy, order === 'ascending' ? 'asc' : 'desc'),
						pagination: { page: Math.floor(offset / pageSize) + 1, pageSize },
						settings,
					},
				],
			};
		},
	});
}
