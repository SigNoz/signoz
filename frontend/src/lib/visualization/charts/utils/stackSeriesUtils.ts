import { StackMode } from 'lib/uPlotV2/config/types';
import uPlot, { AlignedData } from 'uplot';

const SINGLE_GROUP = (): string => '';

/** One mode for the whole chart, or one per series (every series of a group shares it). */
export type StackModeOf = StackMode | ((seriesIndex: number) => StackMode);

/**
 * Stack data cumulatively (top-down: first series = top, last = bottom).
 * When `omit(seriesIndex)` returns true, or its mode is `None`, that series keeps
 * its raw values and contributes nothing to the total. Series stack only with
 * series `groupOf` puts in the same group (one group per Y axis); the default
 * is one group.
 */
export function stackSeries(
	data: AlignedData,
	omit: (seriesIndex: number) => boolean,
	mode: StackModeOf = StackMode.Normal,
	groupOf: (seriesIndex: number) => string = SINGLE_GROUP,
): { data: AlignedData; bands: uPlot.Band[] } {
	if (mode === StackMode.None) {
		return { data, bands: [] };
	}
	const modeOf = typeof mode === 'function' ? mode : (): StackMode => mode;
	const skip = (seriesIndex: number): boolean =>
		omit(seriesIndex) || modeOf(seriesIndex) === StackMode.None;

	const timeAxis = data[0];
	const pointCount = timeAxis.length;
	const valueSeriesCount = data.length - 1; // exclude time axis

	const stackedSeries = buildStackedSeries({
		data,
		valueSeriesCount,
		pointCount,
		omit: skip,
		modeOf,
		groupOf,
	});
	const bands = buildFillBands(valueSeriesCount + 1, skip, groupOf); // +1 for 1-based series indices

	return {
		data: [timeAxis, ...stackedSeries] as AlignedData,
		bands,
	};
}

interface BuildStackedSeriesParams {
	data: AlignedData;
	valueSeriesCount: number;
	pointCount: number;
	omit: (seriesIndex: number) => boolean;
	modeOf: (seriesIndex: number) => StackMode;
	groupOf: (seriesIndex: number) => string;
}

/** A column whose participating series sum to 0 has no share to divide, so every slice is 0. */
function toPercent(value: number, total: number): number {
	return total === 0 ? 0 : (value / total) * 100;
}

/**
 * Accumulate from last series upward: last series = raw values, first = total.
 * Omitted series are copied as-is (no accumulation).
 */
function buildStackedSeries({
	data,
	valueSeriesCount,
	pointCount,
	omit,
	modeOf,
	groupOf,
}: BuildStackedSeriesParams): (number | null)[][] {
	const stackedSeries: (number | null)[][] = Array(valueSeriesCount);
	const groupTotals = new Map<string, number[]>();
	const totalsOf = (seriesIndex: number): number[] => {
		const group = groupOf(seriesIndex);
		let totals = groupTotals.get(group);
		if (!totals) {
			totals = Array(pointCount).fill(0) as number[];
			groupTotals.set(group, totals);
		}
		return totals;
	};

	for (let seriesIndex = valueSeriesCount; seriesIndex >= 1; seriesIndex--) {
		const rawValues = data[seriesIndex] as (number | null)[];

		if (omit(seriesIndex)) {
			stackedSeries[seriesIndex - 1] = rawValues;
		} else {
			const columnTotals = totalsOf(seriesIndex);
			stackedSeries[seriesIndex - 1] = rawValues.map((rawValue, pointIndex) => {
				const numericValue = rawValue == null ? 0 : Number(rawValue);
				return (columnTotals[pointIndex] += numericValue);
			});
		}
	}

	// Scale the running totals once they are final rather than accumulating per-slice
	// percentages: the topmost series then divides the total by itself and lands on
	// exactly 100, where accumulated shares drift past it and stretch the y axis.
	for (let seriesIndex = valueSeriesCount; seriesIndex >= 1; seriesIndex--) {
		if (omit(seriesIndex) || modeOf(seriesIndex) !== StackMode.Percent) {
			continue;
		}
		const columnTotals = totalsOf(seriesIndex);
		stackedSeries[seriesIndex - 1] = stackedSeries[seriesIndex - 1].map(
			(value, pointIndex) => toPercent(value as number, columnTotals[pointIndex]),
		);
	}

	return stackedSeries;
}

/**
 * Bands define fill between consecutive visible series of a group for stacked appearance.
 * uPlot format: [upperSeriesIdx, lowerSeriesIdx].
 */
export function buildFillBands(
	seriesLength: number,
	omit: (seriesIndex: number) => boolean,
	groupOf: (seriesIndex: number) => string,
): uPlot.Band[] {
	const bands: uPlot.Band[] = [];

	for (let seriesIndex = 1; seriesIndex < seriesLength; seriesIndex++) {
		if (omit(seriesIndex)) {
			continue;
		}
		const nextVisibleSeriesIndex = findNextVisibleSeriesIndex(
			seriesLength,
			seriesIndex,
			(candidate) =>
				omit(candidate) || groupOf(candidate) !== groupOf(seriesIndex),
		);
		if (nextVisibleSeriesIndex !== -1) {
			bands.push({ series: [seriesIndex, nextVisibleSeriesIndex] });
		}
	}

	return bands;
}

function findNextVisibleSeriesIndex(
	seriesLength: number,
	afterIndex: number,
	omit: (seriesIndex: number) => boolean,
): number {
	for (let i = afterIndex + 1; i < seriesLength; i++) {
		if (!omit(i)) {
			return i;
		}
	}
	return -1;
}
