import { type MutableRefObject, useMemo } from 'react';
import type { QueryKey } from 'react-query';
// eslint-disable-next-line no-restricted-imports
import { useSelector } from 'react-redux';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { useKeepRowsForSameQuery } from 'container/TracesExplorer/TracesTable/useKeepRowsForSameQuery';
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

export function useDurationHeatmap(
	queryKeyRef?: MutableRefObject<QueryKey | undefined>,
): UseDurationHeatmapReturn {
	const { stagedQuery } = useQueryBuilder();
	const {
		loading: isTimeRangeLoading,
		minTime,
		maxTime,
	} = useSelector<AppState, GlobalReducer>((state) => state.globalTime);

	const rangeSeconds =
		(maxTime - minTime) / NANO_SECOND_MULTIPLIER / MS_PER_SECOND;
	const stepSeconds = getDurationHeatmapStepSeconds(rangeSeconds);
	const query = useMemo(
		() => getDurationHeatmapQuery(stagedQuery, stepSeconds),
		[stagedQuery, stepSeconds],
	);

	const {
		data: queryData,
		isLoading,
		isFetching,
		error,
		isPreviousData,
	} = useGetExplorerQueryRange(
		query,
		PANEL_TYPES.HEATMAP,
		{ enabled: !!query && !isTimeRangeLoading, keepPreviousData: true },
		{},
		undefined,
		queryKeyRef,
		undefined,
		// The window in redux, as the list reads it, so the two cover the same spans.
		'custom',
	);
	const isSameQuery = useKeepRowsForSameQuery(isPreviousData);
	// The kept response's start and end are each rounded to whole seconds.
	const isSameWindowLength =
		!queryData?.params ||
		Math.abs(
			(queryData.params.end - queryData.params.start) / MS_PER_SECOND -
				rangeSeconds,
		) <= 1;
	// keepPreviousData keeps the last grid. Show it only while the same query refetches
	// a window of the same length (auto-refresh), not after a new query, range or zoom.
	const canShowGrid = isSameQuery && (!isPreviousData || isSameWindowLength);
	const data = query && canShowGrid ? queryData : undefined;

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
		isLoading:
			isLoading || !stagedQuery || isTimeRangeLoading || (!!query && !canShowGrid),
		isFetching,
		error,
		emptyMessage: getDurationHeatmapEmptyMessage(stagedQuery),
	};
}
