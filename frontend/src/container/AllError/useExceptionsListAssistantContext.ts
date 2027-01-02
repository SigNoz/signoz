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

import type { UseExceptionsListAssistantContextArgs } from './types';

/** Adds the exception list: its filter, column searches, sort and page; no rows. */
export function useExceptionsListAssistantContext({
	filters,
	exceptionType,
	serviceName,
	orderBy,
	order,
	page,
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
						pagination: { page, pageSize },
						settings,
					},
				],
			};
		},
	});
}
