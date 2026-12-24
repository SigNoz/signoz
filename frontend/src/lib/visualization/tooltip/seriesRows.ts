import { PrecisionOption } from 'lib/visualization/format/precision';
import { getToolTipValue } from 'lib/visualization/format/yAxisConfig';
import { SyncTooltipFilterMode } from 'lib/uPlotV2/interaction/types';
import uPlot, { AlignedData, Series } from 'uplot';

import type { TooltipRow } from './types';

export const FALLBACK_SERIES_COLOR = '#000000';
const NO_DATA = 'No Data';

export function resolveSeriesColor(
	stroke: Series.Stroke | undefined,
	uPlotInstance: uPlot,
	seriesIndex: number,
): string {
	if (typeof stroke === 'function') {
		return String(stroke(uPlotInstance, seriesIndex));
	}
	if (typeof stroke === 'string') {
		return stroke;
	}
	return FALLBACK_SERIES_COLOR;
}

/** Before stacking when the chart keeps those values, else as plotted. */
export function getTooltipBaseValue({
	data,
	unstackedData,
	index,
	dataIndex,
}: {
	data: AlignedData;
	unstackedData?: AlignedData;
	index: number;
	dataIndex: number;
}): number | null {
	return (unstackedData?.[index] ?? data[index])[dataIndex] ?? null;
}

/** Formats a series value; `dataIndex` lets a host look up something else at that point. */
export type SeriesValueFormatter = (
	value: number,
	seriesIndex: number,
	dataIndex: number,
) => string;

export interface SeriesRowsArgs {
	uPlotInstance: uPlot;
	dataIndexes: Array<number | null>;
	unstackedData?: AlignedData;
	yAxisUnit?: string;
	decimalPrecision?: PrecisionOption;
	syncedSeriesIndexes?: number[] | null;
	syncFilterMode?: SyncTooltipFilterMode;
	format?: SeriesValueFormatter;
}

/** Each shown series' row at the cursor, largest value first; the sync matches
 *  are marked active. On a synced cursor the matched series read `No Data`
 *  where they have none, so a gap reads as a gap and not as a missing series. */
export function buildSeriesRows({
	uPlotInstance,
	dataIndexes,
	unstackedData,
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
	for (
		let seriesIndex = 1;
		seriesIndex < uPlotInstance.series.length;
		seriesIndex += 1
	) {
		const series = uPlotInstance.series[seriesIndex];
		if (!series?.show || (allowed != null && !allowed.has(seriesIndex))) {
			continue;
		}
		const base = {
			id: `series-${seriesIndex}`,
			label: String(series.label ?? ''),
			color: resolveSeriesColor(series.stroke, uPlotInstance, seriesIndex),
			seriesIndex,
		};
		const highlighted = matched?.has(seriesIndex) ?? false;
		const dataIndex = dataIndexes[seriesIndex];
		const value =
			dataIndex == null
				? null
				: getTooltipBaseValue({
						data: uPlotInstance.data,
						unstackedData,
						index: seriesIndex,
						dataIndex,
					});

		if (value != null && Number.isFinite(value) && dataIndex != null) {
			rows.push({
				value,
				row: {
					...base,
					value: format(value, seriesIndex, dataIndex),
					active: highlighted,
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
