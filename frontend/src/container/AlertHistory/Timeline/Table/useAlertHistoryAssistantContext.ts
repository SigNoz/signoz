import { DataShapeDTO, KnownDataViewKeyDTO } from '@signozhq/noz-client';
import type { GetRuleHistoryTimelineParams } from 'api/generated/services/sigNoz.schemas';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import {
	toViewSort,
	toViewFilter,
} from 'container/AIAssistant/pageContext/utils/listViews';
import {
	TIMELINE_TABLE_PAGE_SIZE,
	TIMELINE_TIME_FIELD,
} from 'container/AlertHistory/constants';

import { useTimelineTablePage } from './useTimelineTableCursor';

/** Adds the history table: the filter that ran, the Fired or Resolved tab, the time order and the page. */
export function useAlertHistoryAssistantContext({
	filterExpression,
	state,
	order,
}: GetRuleHistoryTimelineParams): void {
	const [page] = useTimelineTablePage();

	useAssistantContext({
		state: () => ({
			dataViews: [
				{
					key: KnownDataViewKeyDTO.alert_history,
					shape: DataShapeDTO.table,
					filter: toViewFilter(filterExpression),
					// The STATE header toggles the order, but the API sorts by time.
					sort: order ? toViewSort(TIMELINE_TIME_FIELD, order) : undefined,
					pagination: { page, pageSize: TIMELINE_TABLE_PAGE_SIZE },
					settings: state ? [{ name: 'state', value: state }] : undefined,
				},
			],
		}),
	});
}
