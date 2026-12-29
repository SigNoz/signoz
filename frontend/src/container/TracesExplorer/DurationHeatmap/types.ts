import type { HeatmapSeries } from 'lib/uPlotV2/plugins/HeatmapPlugin/types';
import type { HeatmapBoxSelection } from 'lib/visualization/charts/types';

export interface UseDurationHeatmapReturn {
	buckets: number[];
	series: HeatmapSeries[];
	/** Column width in seconds. */
	step: number;
	/** Window the shown data was fetched for, in seconds. */
	minTimeScale: number | undefined;
	maxTimeScale: number | undefined;
	isLoading: boolean;
	isError: boolean;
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
