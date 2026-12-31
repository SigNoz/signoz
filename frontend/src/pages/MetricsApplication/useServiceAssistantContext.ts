import { DataShapeDTO, KnownContextTargetKindDTO } from '@signozhq/noz-client';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import { toResourceViewFilter } from 'container/AIAssistant/pageContext/utils/resourceFilter';

import { ASSISTANT_DATA_VIEWS, ASSISTANT_VIEWS } from './constants';
import type { UseServiceAssistantContextArgs } from './types';

/** Adds the service, its open tab and the resource filter on that tab's charts. */
export function useServiceAssistantContext({
	serviceName,
	activeTab,
	resourceFilters,
}: UseServiceAssistantContextArgs): void {
	useAssistantContext({
		root: { kind: KnownContextTargetKindDTO.service, resourceId: serviceName },
		tab: ASSISTANT_VIEWS[activeTab],
		state: () => ({
			dataViews: [
				{
					key: ASSISTANT_DATA_VIEWS[activeTab],
					shape: DataShapeDTO.timeseries,
					filter: toResourceViewFilter(resourceFilters),
				},
			],
		}),
	});
}
