import { useLayoutEffect } from 'react';
import type { UPlotConfigBuilder } from 'lib/uPlotV2/config/UPlotConfigBuilder';
import type { PanelSeries } from 'pages/DashboardPage/DashboardContainer/queryV5/types';
import {
	getPartialTimestamps,
	hasSingleVisiblePoint,
} from 'pages/DashboardPage/DashboardContainer/queryV5/uplotData';

/**
 * The part of a flattened series that shapes its uPlot series options: identity
 * (labels, legend, query, aggregation, so also order and colour) and whether it
 * degrades to points. Values are left out; they reach the plot as data. Used as part
 * of the `useStableChartConfig` structure.
 */
export function seriesStructure(series: PanelSeries[]): unknown[] {
	return series.map(({ values, ...identity }) => ({
		...identity,
		singlePoint: hasSingleVisiblePoint(values),
	}));
}

interface TimeAxisLiveStateArgs {
	series: PanelSeries[];
	minTimeScale?: number;
	maxTimeScale?: number;
}

/**
 * Feeds the per-refresh values of a time-axis chart (the fetched window and the
 * partial-bucket markers) to a config kept by `useStableChartConfig`. Runs as a layout
 * effect, so it lands before `UPlotChart`'s passive effect pushes the new data to the
 * plot (or creates the plot from this builder).
 */
export function useTimeAxisLiveState(
	config: UPlotConfigBuilder,
	{ series, minTimeScale, maxTimeScale }: TimeAxisLiveStateArgs,
): void {
	useLayoutEffect(() => {
		config.updateLiveState({
			timeRange: { min: minTimeScale, max: maxTimeScale },
			seriesPartialTimestamps: series.map((s) => getPartialTimestamps(s.values)),
		});
	}, [config, series, minTimeScale, maxTimeScale]);
}
