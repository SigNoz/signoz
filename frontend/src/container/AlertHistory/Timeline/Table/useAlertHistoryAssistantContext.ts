import { DataShapeDTO, KnownDataViewKeyDTO } from '@signozhq/noz-client';
import type {
	Querybuildertypesv5OrderDirectionDTO,
	RuletypesAlertStateDTO,
} from 'api/generated/services/sigNoz.schemas';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import { toSortDirection } from 'container/AIAssistant/pageContext/utils/listViews';
import { TIMELINE_TABLE_PAGE_SIZE } from 'container/AlertHistory/constants';

import { useTimelineTablePage } from './useTimelineTableCursor';

interface UseAlertHistoryAssistantContextArgs {
	/** The filter that ran, not the draft in the search box. */
	filterExpression: string;
	/** The Fired or Resolved tab; absent on All. */
	stateFilter: RuletypesAlertStateDTO | undefined;
	order: Querybuildertypesv5OrderDirectionDTO;
}

/** Adds the history table: the filter that ran, the Fired or Resolved tab, the time order and the page. */
export function useAlertHistoryAssistantContext({
	filterExpression,
	stateFilter,
	order,
}: UseAlertHistoryAssistantContextArgs): void {
	const [page] = useTimelineTablePage();

	useAssistantContext({
		state: () => ({
			dataViews: [
				{
					key: KnownDataViewKeyDTO.alert_history,
					shape: DataShapeDTO.table,
					filter: filterExpression ? { expression: filterExpression } : undefined,
					// The STATE header toggles the order, but the API sorts by time.
					sort: [
						{ field: { name: 'unixMilli' }, direction: toSortDirection(order) },
					],
					pagination: { page, pageSize: TIMELINE_TABLE_PAGE_SIZE },
					settings: stateFilter
						? [{ name: 'state', value: stateFilter }]
						: undefined,
				},
			],
		}),
	});
}
