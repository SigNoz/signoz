import type { HeatmapSeries } from 'lib/uPlotV2/plugins/HeatmapPlugin/types';

export interface PreparedHeatmapData {
	/** Ascending bucket upper bounds shared by every group; empty means no grid. */
	buckets: number[];
	series: HeatmapSeries[];
	/** The key the grid's step interval is reported under. */
	queryName: string;
}
