import { PrecisionOption } from 'components/Graph/types';
import { getToolTipValue } from 'components/Graph/yAxisConfig';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import dayjs from 'dayjs';
import uPlot, { AlignedData, Series } from 'uplot';
import { formatTimestampOmittingTodaysDate } from 'utils/timeUtils';

import { SyncTooltipFilterMode } from '../../plugins/TooltipPlugin/types';
import { TooltipContentItem } from '../types';

export const FALLBACK_SERIES_COLOR = '#000000';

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

export function buildTooltipContent({
	data,
	unstackedData,
	series,
	dataIndexes,
	activeSeriesIndex,
	uPlotInstance,
	yAxisUnit,
	decimalPrecision,
	isStackedBarChart,
	syncedSeriesIndexes,
	syncFilterMode,
}: {
	data: AlignedData;
	unstackedData?: AlignedData;
	series: Series[];
	dataIndexes: Array<number | null>;
	activeSeriesIndex: number | null;
	uPlotInstance: uPlot;
	yAxisUnit: string;
	decimalPrecision?: PrecisionOption;
	isStackedBarChart?: boolean;
	syncedSeriesIndexes?: number[] | null;
	syncFilterMode?: SyncTooltipFilterMode;
}): TooltipContentItem[] {
	const items: TooltipContentItem[] = [];
	const matchedIndexes =
		syncedSeriesIndexes != null ? new Set(syncedSeriesIndexes) : null;
	const filterMode = syncFilterMode ?? SyncTooltipFilterMode.Filtered;
	// In Filtered mode the matched indexes act as a whitelist; in All mode every
	// series renders and matched indexes only drive row highlighting.
	const allowedIndexes =
		filterMode === SyncTooltipFilterMode.All ? null : matchedIndexes;

	for (let seriesIndex = 1; seriesIndex < series.length; seriesIndex += 1) {
		const seriesItem = series[seriesIndex];
		if (!seriesItem?.show) {
			continue;
		}
		if (allowedIndexes != null && !allowedIndexes.has(seriesIndex)) {
			continue;
		}

		const dataIndex = dataIndexes[seriesIndex];
		const isSync = allowedIndexes != null;
		const isHighlighted = matchedIndexes?.has(seriesIndex) ?? false;

		if (dataIndex === null) {
			if (isSync) {
				items.push({
					label: String(seriesItem.label ?? ''),
					seriesIndex,
					value: 0,
					tooltipValue: 'No Data',
					color: resolveSeriesColor(seriesItem.stroke, uPlotInstance, seriesIndex),
					isActive: false,
					isHighlighted,
				});
			}
			continue;
		}

		const baseValue = getTooltipBaseValue({
			data,
			unstackedData,
			index: seriesIndex,
			dataIndex,
			isStackedBarChart,
			series,
		});

		if (Number.isFinite(baseValue) && baseValue !== null) {
			items.push({
				label: String(seriesItem.label ?? ''),
				seriesIndex,
				value: baseValue,
				tooltipValue: getToolTipValue(baseValue, yAxisUnit, decimalPrecision),
				color: resolveSeriesColor(seriesItem.stroke, uPlotInstance, seriesIndex),
				isActive: seriesIndex === activeSeriesIndex,
				isHighlighted,
			});
		} else if (isSync) {
			items.push({
				label: String(seriesItem.label ?? ''),
				seriesIndex,
				value: 0,
				tooltipValue: 'No Data',
				color: resolveSeriesColor(seriesItem.stroke, uPlotInstance, seriesIndex),
				isActive: false,
				isHighlighted,
			});
		}
	}

	items.sort((a, b) => b.value - a.value);

	return items;
}

/**
 * The interval a point covers, in seconds: up to the next point, or, at the last
 * point, as long as the step before it. A lone point has no window.
 */
export function resolveTooltipWindow(
	timestamps: ArrayLike<number>,
	index: number,
): { start: number; end: number | null } | null {
	const start = timestamps[index];
	if (start == null) {
		return null;
	}
	const next = timestamps[index + 1];
	if (next != null) {
		return { start, end: next };
	}
	const previous = timestamps[index - 1];
	return { start, end: previous == null ? null : start + (start - previous) };
}

/**
 * `11:50:00 – 11:51:59`: the window's last second, so two neighbours never share an
 * edge. The start drops today's date; the end repeats a date only across midnight.
 */
export function formatTooltipWindow(
	start: number,
	end: number | null,
	timezone: string,
): string {
	const startText = formatTimestampOmittingTodaysDate(start * 1000, timezone);
	if (end == null) {
		return startText;
	}
	const last = dayjs((end - 1) * 1000).tz(timezone);
	const endText = last.isSame(dayjs(start * 1000).tz(timezone), 'day')
		? last.format(DATE_TIME_FORMATS.TIME_SECONDS)
		: last.format(DATE_TIME_FORMATS.MONTH_DATETIME_SECONDS);
	return `${startText} – ${endText}`;
}
