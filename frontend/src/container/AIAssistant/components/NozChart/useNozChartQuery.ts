import { useMemo } from 'react';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import { useGetQueryRangeV5 } from 'pages/DashboardPage/DashboardContainer/hooks/useGetQueryRangeV5';
import type { PanelQueryCapabilities } from 'pages/DashboardPage/DashboardContainer/Panels/types/panelCapabilities';
import { getBuilderQueries } from 'pages/DashboardPage/DashboardContainer/Panels/utils/getBuilderQueries';
import {
	buildQueryRangeRequest,
	extractLegendMap,
	hasRunnableQueries,
} from 'pages/DashboardPage/DashboardContainer/queryV5/buildQueryRangeRequest';

import { LIST_ROW_LIMIT } from './constants';
import type { NozChartSpec, UseNozChartQueryReturn } from './types';

/** Runs a chart's query over its own window: unlike a dashboard panel, it never follows the page's time or variables. */
export function useNozChartQuery(
	{ panel, window, variables }: NozChartSpec,
	queryCapabilities: PanelQueryCapabilities,
): UseNozChartQueryReturn {
	const { plugin, queries } = panel.spec;

	const requestPayload = useMemo(() => {
		const visualization =
			plugin.spec && 'visualization' in plugin.spec
				? plugin.spec.visualization
				: undefined;
		const isUnlimitedList =
			queryCapabilities.serverPaginated && !getBuilderQueries(queries)[0]?.limit;

		return buildQueryRangeRequest({
			queries,
			queryCapabilities,
			startMs: window.startMs,
			endMs: window.endMs,
			fillGaps: Boolean(
				visualization && 'fillSpans' in visualization && visualization.fillSpans,
			),
			pagination: isUnlimitedList
				? { offset: 0, limit: LIST_ROW_LIMIT }
				: undefined,
			variables,
		});
	}, [plugin.spec, queries, queryCapabilities, window, variables]);

	const {
		data: response,
		isFetching,
		error,
		refetch,
	} = useGetQueryRangeV5({
		requestPayload,
		queryKey: [REACT_QUERY_KEY.NOZ_CHART, requestPayload],
		enabled: hasRunnableQueries(queries),
	});

	const data = useMemo(
		() => ({ response, requestPayload, legendMap: extractLegendMap(queries) }),
		[response, requestPayload, queries],
	);

	return { data, isFetching, error, refetch };
}
