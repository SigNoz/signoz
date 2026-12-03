import { DataShapeDTO, KnownDataViewKeyDTO } from '@signozhq/noz-client';
import { convertFiltersToExpression } from 'components/QueryBuilderV2/utils';
import { useAssistantState } from 'container/AIAssistant/pageContext/hooks/useAssistantState';
import type { IResourceAttribute } from 'hooks/useResourceAttribute/types';
import { resourceAttributesToTracesFilterItems } from 'hooks/useResourceAttribute/utils';

/** Adds the services table with its resource filter; search, sort and page live inside the antd table, out of reach. */
export function useServicesListAssistantContext(
	resourceFilters: IResourceAttribute[],
): void {
	useAssistantState(() => {
		const { expression } = convertFiltersToExpression({
			items: resourceAttributesToTracesFilterItems(resourceFilters),
			op: 'AND',
		});
		return {
			state: {
				dataViews: [
					{
						key: KnownDataViewKeyDTO.service_list,
						shape: DataShapeDTO.table,
						filter: expression ? { expression } : undefined,
					},
				],
			},
		};
	});
}
