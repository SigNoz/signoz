import { useMemo } from 'react';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { useGetExplorerQueryRange } from 'hooks/queryBuilder/useGetExplorerQueryRange';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { MS_PER_SECOND } from 'lib/visualization/charts/Heatmap/constants';
import {
	prepareHeatmapData,
	resolveHeatmapStep,
} from 'lib/visualization/charts/Heatmap/prepareHeatmapData';

import type { UseDurationHeatmapReturn } from './types';
import {
	getDurationHeatmapQuery,
	getHeatmapResults,
	getDurationHeatmapEmptyMessage,
} from './utils';

export function useDurationHeatmap(): UseDurationHeatmapReturn {
	const { stagedQuery } = useQueryBuilder();

	const query = useMemo(
		() => getDurationHeatmapQuery(stagedQuery),
		[stagedQuery],
	);

	const { data, isLoading, isError } = useGetExplorerQueryRange(
		query,
		PANEL_TYPES.HEATMAP,
		{ enabled: !!query },
	);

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
		isLoading,
		isError,
		emptyMessage: getDurationHeatmapEmptyMessage(stagedQuery),
	};
}
