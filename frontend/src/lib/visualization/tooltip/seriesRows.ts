import { PrecisionOption } from 'components/Graph/types';
import { getToolTipValue } from 'components/Graph/yAxisConfig';
import { SyncTooltipFilterMode } from 'lib/uPlotV2/interaction/types';
import uPlot, { AlignedData, Series } from 'uplot';

import type { TooltipRow } from './model';

export const FALLBACK_SERIES_COLOR = '#000000';
const NO_DATA = 'No Data';

export function resolveSeriesColor(
	stroke: Series.Stroke | undefined,
	u: uPlot,
	seriesIndex: number,
): string {
	if (typeof stroke === 'function') {
		return String(stroke(u, seriesIndex));
	}
	if (typeof stroke === 'string') {
		return stroke;
	}
	return FALLBACK_SERIES_COLOR;
}

export function getTooltipBaseValue({
	data,
	unstackedData,
	index,
	dataIndex,
	isStackedBarChart,
	series,
}: {
	data: AlignedData;
	unstackedData?: AlignedData;
	index: number;
	dataIndex: number;
	isStackedBarChart?: boolean;
	series?: Series[];
}): number | null {
	// The subtraction below only recovers the raw value under `normal` stacking.
	const unstackedSeries = unstackedData?.[index];
	if (unstackedSeries) {
		return unstackedSeries[dataIndex] ?? null;
	}

	let baseValue = data[index][dataIndex] ?? null;
	// Top-down stacking (first series at top): raw = stacked[i] - stacked[nextVisible].
	// When series are hidden, we must use the next *visible* series, not index+1,
	// since hidden series keep raw values and would produce negative/wrong results.
	if (isStackedBarChart && baseValue !== null && series) {
		let nextVisibleSeriesIdx = -1;
		for (let seriesIdx = index + 1; seriesIdx < series.length; seriesIdx++) {
			if (series[seriesIdx]?.show) {
				nextVisibleSeriesIdx = seriesIdx;
				break;
			}
		}
		if (nextVisibleSeriesIdx >= 1) {
			const nextStackedValue = data[nextVisibleSeriesIdx][dataIndex] ?? 0;
			baseValue = baseValue - nextStackedValue;
		}
	}
	return baseValue;
}

/** Formats a series value; `dataIndex` lets a host look up something else at that point. */
export type SeriesValueFormatter = (
	value: number,
	seriesIndex: number,
	dataIndex: number,
) => string;

export interface SeriesRowsArgs {
	u: uPlot;
	dataIndexes: Array<number | null>;
	activeSeriesIndex: number | null;
	unstackedData?: AlignedData;
	isStackedBarChart?: boolean;
	yAxisUnit?: string;
	decimalPrecision?: PrecisionOption;
	syncedSeriesIndexes?: number[] | null;
	syncFilterMode?: SyncTooltipFilterMode;
	format?: SeriesValueFormatter;
}

/** Each shown series' row at the cursor, largest value first. On a synced
 *  cursor the matched series read `No Data` where they have none, so a gap
 *  reads as a gap and not as a missing series. */
export function buildSeriesRows({
	u,
	dataIndexes,
	activeSeriesIndex,
	unstackedData,
	isStackedBarChart,
	yAxisUnit = '',
	decimalPrecision,
	syncedSeriesIndexes,
	syncFilterMode = SyncTooltipFilterMode.Filtered,
	format = (value): string =>
		getToolTipValue(value, yAxisUnit, decimalPrecision),
}: SeriesRowsArgs): TooltipRow[] {
	const matched =
		syncedSeriesIndexes != null ? new Set(syncedSeriesIndexes) : null;
	// Filtered mode lists only the matches; All mode lists everything and marks them.
	const allowed = syncFilterMode === SyncTooltipFilterMode.All ? null : matched;
	const isSync = allowed != null;

	const rows: Array<{ row: TooltipRow; value: number }> = [];
	for (let seriesIndex = 1; seriesIndex < u.series.length; seriesIndex += 1) {
		const series = u.series[seriesIndex];
		if (!series?.show || (allowed != null && !allowed.has(seriesIndex))) {
			continue;
		}
		const base = {
			id: `series-${seriesIndex}`,
			label: String(series.label ?? ''),
			color: resolveSeriesColor(series.stroke, u, seriesIndex),
			seriesIndex,
		};
		const highlighted = matched?.has(seriesIndex) ?? false;
		const dataIndex = dataIndexes[seriesIndex];
		const value =
			dataIndex == null
				? null
				: getTooltipBaseValue({
						data: u.data,
						unstackedData,
						index: seriesIndex,
						dataIndex,
						isStackedBarChart,
						series: u.series,
					});

		if (value != null && Number.isFinite(value) && dataIndex != null) {
			rows.push({
				value,
				row: {
					...base,
					value: format(value, seriesIndex, dataIndex),
					active: seriesIndex === activeSeriesIndex || highlighted,
				},
			});
		} else if (isSync) {
			rows.push({
				value: 0,
				row: { ...base, value: NO_DATA, active: highlighted },
			});
		}
	}

	rows.sort((a, b) => b.value - a.value);
	return rows.map((entry) => entry.row);
}
