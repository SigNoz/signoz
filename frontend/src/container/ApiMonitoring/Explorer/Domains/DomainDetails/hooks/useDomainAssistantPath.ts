import {
	type ContextNodeDTO,
	type DataViewDTO,
	DataShapeDTO,
	KnownDataSignalDTO,
} from '@signozhq/noz-client';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import { toViewFilter } from 'container/AIAssistant/pageContext/utils/listViews';

import { VIEWS } from '../constants';

const TAB_DATA_VIEWS: Record<VIEWS, Pick<DataViewDTO, 'key' | 'shape'>> = {
	[VIEWS.ALL_ENDPOINTS]: { key: 'endpoint_list', shape: DataShapeDTO.table },
	[VIEWS.ENDPOINT_STATS]: {
		key: 'endpoint_stats',
		shape: DataShapeDTO.timeseries,
	},
	[VIEWS.TOP_ERRORS]: { key: 'top_error_list', shape: DataShapeDTO.table },
};

interface UseDomainAssistantPathArgs {
	domainName: string;
	/** Empty while the tab covers every endpoint of the domain. */
	endPointName?: string;
	view: VIEWS;
	/** In seconds. */
	timeRange: { startTime: number; endTime: number };
	/** The whole filter the open tab ran with, its domain and endpoint scope included. */
	filterExpression: string;
	groupBy?: string[];
}

/** Adds the domain a drawer shows, and its picked endpoint, as the focused path with the open tab's query. */
export function useDomainAssistantPath({
	domainName,
	endPointName,
	view,
	timeRange,
	filterExpression,
	groupBy = [],
}: UseDomainAssistantPathArgs): void {
	useAssistantContext({
		path: () => {
			const state: ContextNodeDTO['state'] = {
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
						groupBy: groupBy.map((name) => ({ name })),
					},
				],
			};
			const domain = { kind: 'domain', resourceId: domainName };
			return endPointName
				? [
						{ target: domain },
						{ target: { kind: 'endpoint', resourceId: endPointName }, state },
					]
				: [{ target: domain, state }];
		},
		focused: true,
	});
}
