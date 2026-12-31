import { DataShapeDTO, KnownDataViewKeyDTO } from '@signozhq/noz-client';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import { toResourceViewFilter } from 'container/AIAssistant/pageContext/utils/resourceFilter';
import type { IResourceAttribute } from 'hooks/useResourceAttribute/types';

/** Adds the services table with its resource filter; search, sort and page live inside the antd table, out of reach. */
export function useServicesListAssistantContext(
	resourceFilters: IResourceAttribute[],
): void {
	useAssistantContext({
		state: () => ({
			dataViews: [
				{
					key: KnownDataViewKeyDTO.service_list,
					shape: DataShapeDTO.table,
					filter: toResourceViewFilter(resourceFilters),
				},
			],
		}),
	});
}
