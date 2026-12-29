import { useMemo } from 'react';
// eslint-disable-next-line no-restricted-imports
import { useSelector } from 'react-redux';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { useGetExplorerQueryRange } from 'hooks/queryBuilder/useGetExplorerQueryRange';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { MS_PER_SECOND } from 'lib/visualization/charts/Heatmap/constants';
import {
	prepareHeatmapData,
	resolveHeatmapStep,
} from 'lib/visualization/charts/Heatmap/prepareHeatmapData';

import type { AppState } from 'store/reducers';
import type { GlobalReducer } from 'types/reducer/globalTime';
import { NANO_SECOND_MULTIPLIER } from 'store/globalTime/utils';

import type { UseDurationHeatmapReturn } from './types';
import {
	getDurationHeatmapQuery,
	getDurationHeatmapStepSeconds,
	getHeatmapResults,
	getDurationHeatmapEmptyMessage,
} from './utils';

export function useDurationHeatmap(): UseDurationHeatmapReturn {
	const { stagedQuery } = useQueryBuilder();
	const {
		loading: isTimeRangeLoading,
		minTime,
		maxTime,
	} = useSelector<AppState, GlobalReducer>((state) => state.globalTime);

	const query = useMemo(
		() =>
			getDurationHeatmapQuery(
				stagedQuery,
				getDurationHeatmapStepSeconds(
					(maxTime - minTime) / NANO_SECOND_MULTIPLIER / MS_PER_SECOND,
				),
			),
		[stagedQuery, minTime, maxTime],
	);

	const {
		data: queryData,
		isLoading,
		isError,
	} = useGetExplorerQueryRange(
		query,
		PANEL_TYPES.HEATMAP,
		{ enabled: !!query && !isTimeRangeLoading, keepPreviousData: true },
		{},
		undefined,
		undefined,
		undefined,
		// The window in redux, as the list reads it, so the two cover the same spans.
		'custom',
	);
	// keepPreviousData keeps the last grid after the query becomes one the heatmap cannot show.
	const data = query ? queryData : undefined;

	const { buckets, series, queryName } = useMemo(
		() =>
			prepareHeatmapData({
				results: getHeatmapResults(data?.rawV5Response),
				legendMap: data?.legendMap ?? {},
			}),
		[data?.rawV5Response, data?.legendMap],
	);

	const step = useMemo(
		() =>
			resolveHeatmapStep({
				series,
				stepInterval: data?.rawV5Response?.meta?.stepIntervals?.[queryName],
			}),
		[series, queryName, data?.rawV5Response],
	);

	// From the request that produced the data, so the axis spans the columns drawn.
	const { minTimeScale, maxTimeScale } = useMemo(() => {
		const params = data?.params;
		return params
			? {
					minTimeScale: Math.floor(params.start / MS_PER_SECOND),
					maxTimeScale: Math.floor(params.end / MS_PER_SECOND),
				}
			: { minTimeScale: undefined, maxTimeScale: undefined };
	}, [data?.params]);

	return {
		buckets,
		series,
		step,
		minTimeScale,
		maxTimeScale,
		isLoading: isLoading || !stagedQuery || isTimeRangeLoading,
		isError,
		emptyMessage: getDurationHeatmapEmptyMessage(stagedQuery),
	};
}
