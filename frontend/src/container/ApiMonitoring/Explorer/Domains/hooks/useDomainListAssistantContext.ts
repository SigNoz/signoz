import { DataShapeDTO, KnownDataSignalDTO } from '@signozhq/noz-client';
import { combineInitialAndUserExpression } from 'components/QueryBuilderV2/QueryV2/QuerySearch/utils';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import { toViewFilter } from 'container/AIAssistant/pageContext/utils/listViews';
import { clientKindExpression } from 'container/ApiMonitoring/utils';

interface UseDomainListAssistantContextArgs {
	/** The user's filter as it ran; the list's own span kind filter is added here. */
	filterExpression: string;
	isShowingIP: boolean;
}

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
					filter: toViewFilter(
						combineInitialAndUserExpression(clientKindExpression, filterExpression),
					),
					settings: [{ name: 'show_ip', value: isShowingIP }],
				},
			],
		}),
	});
}
