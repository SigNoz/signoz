import type { SeriesPointSelectionDTO } from '@signozhq/noz-client';
import type { ChartClickData } from 'lib/uPlotV2/plugins/TooltipPlugin/types';
import type { PanelSeries } from 'pages/DashboardPage/DashboardContainer/queryV5/types';

const MAX_SERIES_LABELS = 32;

/** The pinned series' point; undefined when no series is under the cursor or it has no value there. */
export function toSeriesPoint(
	{ focusedSeries, clickedDataTimestamp }: ChartClickData,
	series: PanelSeries[],
	unit?: string,
): SeriesPointSelectionDTO | undefined {
	// uPlot's series 0 is the x axis.
	const pinned = focusedSeries
		? series[focusedSeries.seriesIndex - 1]
		: undefined;
	// The series' own value: a stacked chart plots running totals.
	const point = pinned?.values.find(
		({ timestamp }) => Math.floor(timestamp / 1000) === clickedDataTimestamp,
	);
	if (!pinned || !point || !Number.isFinite(point.value)) {
		return undefined;
	}
	const labels = Object.entries(pinned.labels)
		.slice(0, MAX_SERIES_LABELS)
		.map(([name, value]) => ({ name, value }));
	return {
		kind: 'series_point',
		// Chart x values are Unix seconds.
		atMs: Math.round(clickedDataTimestamp * 1000),
		value: point.value,
		...(unit ? { unit } : {}),
		...(labels.length ? { series: labels } : {}),
	};
}
