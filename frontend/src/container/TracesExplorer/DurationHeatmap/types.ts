import type { MutableRefObject } from 'react';
import type { QueryKey } from 'react-query';
import type { HeatmapSeries } from 'lib/uPlotV2/plugins/HeatmapPlugin/types';
import type { HeatmapBoxSelection } from 'lib/visualization/charts/types';
import type { QueryRangeDataV5 } from 'types/api/v5/queryRange';

export type QueryRangeResult = QueryRangeDataV5['results'][number];

export interface DurationHeatmapProps {
	/** Holds the key of the current request, so the page can cancel it. */
	queryKeyRef?: MutableRefObject<QueryKey | undefined>;
	onFetchingChange: (isFetching: boolean) => void;
}

export interface UseDurationHeatmapReturn {
	buckets: number[];
	series: HeatmapSeries[];
	/** Column width in seconds. */
	step: number;
	/** Window the shown data was fetched for, in seconds. */
	minTimeScale: number | undefined;
	maxTimeScale: number | undefined;
	isLoading: boolean;
	isFetching: boolean;
	error: Error | null;
	/** Shown when there is no grid to draw. */
	emptyMessage: string;
}

export type UseDurationHeatmapSelectionArgs = Pick<
	UseDurationHeatmapReturn,
	'minTimeScale' | 'maxTimeScale'
>;

export interface UseDurationHeatmapSelectionReturn {
	onBoxSelect: (selection: HeatmapBoxSelection) => void;
}
