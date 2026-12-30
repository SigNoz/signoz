import {
	type ContextStateDTO,
	type DataViewDTO,
	DataShapeDTO,
	KnownDataSignalDTO,
} from '@signozhq/noz-client';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import { toViewFilter } from 'container/AIAssistant/pageContext/utils/listViews';
import type { UseDomainAssistantPathArgs } from 'container/ApiMonitoring/types';

import { MAX_ENDPOINT_ID_LENGTH, VIEWS } from '../constants';

const TAB_DATA_VIEWS: Record<VIEWS, Pick<DataViewDTO, 'key' | 'shape'>> = {
	[VIEWS.ALL_ENDPOINTS]: { key: 'endpoint_list', shape: DataShapeDTO.table },
	[VIEWS.ENDPOINT_STATS]: {
		key: 'endpoint_stats',
		shape: DataShapeDTO.timeseries,
	},
	[VIEWS.TOP_ERRORS]: { key: 'top_error_list', shape: DataShapeDTO.table },
};

/** Adds the domain a drawer shows, and its picked endpoint, as the focused path with the open tab's query. */
export function useDomainAssistantPath({
	domainName,
	endPointName,
	view,
	timeRange,
	filterExpression,
	groupBy,
}: UseDomainAssistantPathArgs): void {
	useAssistantContext({
		path: () => {
			const state: ContextStateDTO = {
				time: {
					mode: 'range',
					startMs: timeRange.startTime * 1000,
					endMs: timeRange.endTime * 1000,
				},
				activeViewPath: [view],
				dataViews: [
					{
						...TAB_DATA_VIEWS[view],
						signal: KnownDataSignalDTO.traces,
						filter: toViewFilter(filterExpression),
						groupBy: groupBy?.map((name) => ({ name })),
					},
				],
			};
			const domain = { kind: 'domain', resourceId: domainName };
			// Too long for an ID; the tab's filter still holds the whole URL
			if (!endPointName || endPointName.length > MAX_ENDPOINT_ID_LENGTH) {
				return [{ target: domain, state }];
			}
			return [
				{ target: domain },
				{ target: { kind: 'endpoint', resourceId: endPointName }, state },
			];
		},
		focused: true,
	});
}
