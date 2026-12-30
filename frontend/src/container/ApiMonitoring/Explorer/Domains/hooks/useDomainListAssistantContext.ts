import { DataShapeDTO, KnownDataSignalDTO } from '@signozhq/noz-client';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import { toViewFilter } from 'container/AIAssistant/pageContext/utils/listViews';
import type { UseDomainListAssistantContextArgs } from 'container/ApiMonitoring/types';

/** Adds the external domain list: the filter it ran with and whether it lists IP addresses; no rows. */
export function useDomainListAssistantContext({
	filterExpression,
	isShowingIP,
}: UseDomainListAssistantContextArgs): void {
	useAssistantContext({
		state: () => ({
			dataViews: [
				{
					key: 'domain_list',
					shape: DataShapeDTO.table,
					signal: KnownDataSignalDTO.traces,
					filter: toViewFilter(filterExpression),
					settings: [{ name: 'show_ip', value: isShowingIP }],
				},
			],
		}),
	});
}
