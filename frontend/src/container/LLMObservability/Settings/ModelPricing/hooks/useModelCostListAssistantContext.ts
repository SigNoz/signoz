import { type ContextSettingDTO, DataShapeDTO } from '@signozhq/noz-client';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';

import { MODEL_COSTS_TAB, type SourceFilter } from '../constants';
import { useModelPricingTab } from './useModelPricingTab';

interface UseModelCostListAssistantContextArgs {
	hasSearch: boolean;
	source: SourceFilter;
	page: number;
	pageSize: number;
}

/** Adds the model cost list: its source filter and page, and only that a search is applied; no prices. */
export function useModelCostListAssistantContext({
	hasSearch,
	source,
	page,
	pageSize,
}: UseModelCostListAssistantContextArgs): void {
	const [activeTab] = useModelPricingTab();

	useAssistantContext({
		state: () => {
			// A visited tab stays mounted while another one is open.
			if (activeTab !== MODEL_COSTS_TAB) {
				return null;
			}
			const settings: ContextSettingDTO[] = [];
			if (source !== 'all') {
				settings.push({ name: 'source', value: source });
			}
			if (hasSearch) {
				settings.push({ name: 'search_applied', value: true });
			}
			return {
				dataViews: [
					{
						key: 'model_cost_list',
						shape: DataShapeDTO.table,
						pagination: { page, pageSize },
						settings,
					},
				],
			};
		},
	});
}
