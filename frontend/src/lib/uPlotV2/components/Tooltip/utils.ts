import { PrecisionOption } from 'components/Graph/types';
import { getToolTipValue } from 'components/Graph/yAxisConfig';
import type { ScaleFormat } from 'lib/uPlotV2/config/types';
import { PRIMARY_SCALE_KEY, X_SCALE_KEY } from 'lib/uPlotV2/constants';
import { resolveScaleFormat } from 'lib/uPlotV2/utils/scaleFormat';
import uPlot, { AlignedData, Series } from 'uplot';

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

/** A synced receiver row for a series with nothing at the cursor. */
function noDataItem(
	seriesItem: Series,
	uPlotInstance: uPlot,
	seriesIndex: number,
	isHighlighted: boolean,
): TooltipContentItem {
	return {
		label: String(seriesItem.label ?? ''),
		value: 0,
		tooltipValue: 'No Data',
		scaleKey: seriesItem.scale,
		color: resolveSeriesColor(seriesItem.stroke, uPlotInstance, seriesIndex),
		isActive: false,
		isHighlighted,
	};
}

const SECONDARY_AXIS_HEADING = 'Secondary axis';

/**
 * What names an axis in a tooltip heading: its title, else which axis it is. A unit alone
 * can't tell two axes apart. Secondary axes are numbered in `scaleFormats` order, which
 * includes the axes that aren't drawn.
 */
function axisHeading(
	scaleKey: string,
	scaleFormats: Record<string, ScaleFormat> | undefined,
): string {
	const label = scaleFormats?.[scaleKey]?.label;
	if (label) {
		return label;
	}
	if (scaleKey === PRIMARY_SCALE_KEY) {
		return 'Primary axis';
	}
	const position = Object.keys(scaleFormats ?? {})
		.filter((key) => key !== PRIMARY_SCALE_KEY)
		.indexOf(scaleKey);
	return position < 0
		? SECONDARY_AXIS_HEADING
		: `${SECONDARY_AXIS_HEADING} ${position + 1}`;
}

/** Names each row's axis and heads the first row of each, once sorted, when more than one axis shows. */
function setAxisGroupLabels(
	items: TooltipContentItem[],
	scaleFormats: Record<string, ScaleFormat> | undefined,
): void {
	const scaleKeyOf = (item: TooltipContentItem): string =>
		item.scaleKey ?? PRIMARY_SCALE_KEY;
	if (new Set(items.map(scaleKeyOf)).size < 2) {
		return;
	}
	items.forEach((item, index) => {
		const scaleKey = scaleKeyOf(item);
		item.axisLabel = axisHeading(scaleKey, scaleFormats);
		if (index === 0 || scaleKeyOf(items[index - 1]) !== scaleKey) {
			item.groupLabel = item.axisLabel;
		}
	});
}

/** Rows group by axis, in axis order, so values in different units never interleave. */
function axisRankOf(
	uPlotInstance: uPlot,
): (item: TooltipContentItem) => number {
	const scaleOrder = (uPlotInstance.axes ?? [])
		.map((axis) => axis.scale)
		.filter(
			(scale): scale is string => scale !== undefined && scale !== X_SCALE_KEY,
		);
	return (item): number =>
		item.scaleKey === undefined ? -1 : scaleOrder.indexOf(item.scaleKey);
}

export function buildTooltipContent({
	data,
	unstackedData,
	series,
	dataIndexes,
	activeSeriesIndex,
	uPlotInstance,
	yAxisUnit,
	scaleFormats,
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
	/** Unit for a series whose scale is missing from `scaleFormats`; a listed scale without a unit stays unitless. */
	yAxisUnit: string;
	/** Unit and decimals per value scale key (`UPlotConfigBuilder.getScaleFormats`). */
	scaleFormats?: Record<string, ScaleFormat>;
	/** Fallback for a series whose scale has no decimals in `scaleFormats`. */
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
				items.push(
					noDataItem(seriesItem, uPlotInstance, seriesIndex, isHighlighted),
				);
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
			const { unit, decimalPrecision: precision } = resolveScaleFormat(
				scaleFormats,
				seriesItem.scale,
				{ unit: yAxisUnit, decimalPrecision },
			);
			items.push({
				label: String(seriesItem.label ?? ''),
				value: baseValue,
				tooltipValue: getToolTipValue(baseValue, unit, precision),
				scaleKey: seriesItem.scale,
				color: resolveSeriesColor(seriesItem.stroke, uPlotInstance, seriesIndex),
				isActive: seriesIndex === activeSeriesIndex,
				isHighlighted,
			});
		} else if (isSync) {
			items.push(
				noDataItem(seriesItem, uPlotInstance, seriesIndex, isHighlighted),
			);
		}
	}

	const rankOf = axisRankOf(uPlotInstance);
	items.sort((a, b) => rankOf(a) - rankOf(b) || b.value - a.value);
	setAxisGroupLabels(items, scaleFormats);

	return items;
}
