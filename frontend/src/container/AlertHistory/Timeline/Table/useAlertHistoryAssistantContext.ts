import { DataShapeDTO, KnownDataViewKeyDTO } from '@signozhq/noz-client';
import { RuletypesAlertStateDTO } from 'api/generated/services/sigNoz.schemas';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import { TIMELINE_TABLE_PAGE_SIZE } from 'container/AlertHistory/constants';
import { TimelineFilter } from 'container/AlertHistory/types';
import useUrlQuery from 'hooks/useUrlQuery';

import { useTimelineTablePage } from './useTimelineTableCursor';

const STATE_FILTERS = new Map<string | null, RuletypesAlertStateDTO>([
	[TimelineFilter.FIRED, RuletypesAlertStateDTO.firing],
	[TimelineFilter.RESOLVED, RuletypesAlertStateDTO.inactive],
]);

interface UseAlertHistoryAssistantContextArgs {
	/** The filter that ran, not the draft in the search box. */
	filterExpression: string;
}

/** Adds the history table: the filter that ran, the Fired or Resolved tab, and the page. */
export function useAlertHistoryAssistantContext({
	filterExpression,
}: UseAlertHistoryAssistantContextArgs): void {
	const [page] = useTimelineTablePage();
	const timelineFilter = useUrlQuery().get('timelineFilter');
	const stateFilter = STATE_FILTERS.get(timelineFilter);

	useAssistantContext({
		state: () => ({
			dataViews: [
				{
					key: KnownDataViewKeyDTO.alert_history,
					shape: DataShapeDTO.table,
					filter: filterExpression ? { expression: filterExpression } : undefined,
					pagination: { page, pageSize: TIMELINE_TABLE_PAGE_SIZE },
					settings: stateFilter
						? [{ name: 'state', value: stateFilter }]
						: undefined,
				},
			],
		}),
	});
}
