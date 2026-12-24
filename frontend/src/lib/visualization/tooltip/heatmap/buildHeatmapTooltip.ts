import { PrecisionOption } from 'components/Graph/types';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import dayjs from 'dayjs';
import {
	createBucketValueFormatter,
	formatRowLabel,
	resolveColumnIndex,
	resolveRowIndex,
} from 'lib/uPlotV2/plugins/HeatmapPlugin/geometry';
import {
	HeatmapSeries,
	HeatmapYAxis,
} from 'lib/uPlotV2/plugins/HeatmapPlugin/types';
import type uPlot from 'uplot';
import 'utils/timeUtils';

import type { TooltipModel, TooltipRow } from '../types';

/** Rows shown either side of the hovered one. */
const NEIGHBOUR_SPAN = 2;
/** Below this, the header needs seconds to distinguish columns. */
const SUB_MINUTE_STEP = 60;

export const NO_DATA_LABEL = 'no data';

/** A cell is an interval, so a single instant would misreport what it contains.
 *  The start carries the date; the end repeats it only across midnight. */
export function formatColumnRange({
	start,
	step,
	timezone,
}: {
	/** Column start, in seconds. */
	start: number;
	/** Column width, in seconds. */
	step: number;
	timezone: string;
}): string {
	const time =
		step < SUB_MINUTE_STEP
			? DATE_TIME_FORMATS.TIME_SECONDS
			: DATE_TIME_FORMATS.TIME;
	const dated = `${DATE_TIME_FORMATS.DATE_SHORT} ${time}`;
	const from = dayjs(start * 1000).tz(timezone);
	const to = dayjs((start + step) * 1000).tz(timezone);
	const toFormat = to.isSame(from, 'day') ? time : dated;
	return `${from.format(dated)} → ${to.format(toFormat)}`;
}

export function formatCount(count: number | null): string {
	return count === null ? NO_DATA_LABEL : count.toLocaleString();
}

/** `<1%` rather than `0%`, so a group that did contribute never reads as one
 *  that didn't. */
export function formatShare(share: number): string {
	if (share > 0 && share < 0.005) {
		return '<1%';
	}
	return `${Math.round(share * 100)}%`;
}

export interface HeatmapCell {
	row: number;
	column: number;
	timestamp: number;
	count: number | null;
}

/** The cell under the cursor, from its position: uPlot's `cursor.idx` snaps to
 *  the nearest timestamp, so half of every column would report its neighbour. */
export function resolveHoveredCell(
	uPlotInstance: uPlot,
	yAxis: HeatmapYAxis,
	step: number,
): HeatmapCell | null {
	const { left = -10, top = -10 } = uPlotInstance.cursor;
	if (left < 0 || top < 0) {
		return null;
	}
	const timestamps = uPlotInstance.data[0] as ArrayLike<number>;
	const column = resolveColumnIndex(
		timestamps,
		uPlotInstance.posToVal(left, 'x'),
		step,
	);
	const row = resolveRowIndex(yAxis.edges, uPlotInstance.posToVal(top, 'y'));
	if (column === null || row === null) {
		return null;
	}
	return {
		row,
		column,
		timestamp: timestamps[column],
		count:
			(uPlotInstance.data[row + 1] as Array<number | null> | undefined)?.[
				column
			] ?? null,
	};
}

/** The buckets either side of the hovered one, highest first, so a mode reads
 *  as a shape rather than a single number. */
export function buildBucketRows({
	counts,
	yAxis,
	row,
	column,
	yAxisUnit,
	decimalPrecision,
}: {
	/** Row-major, as the renderer draws them. */
	counts: Array<ArrayLike<number | null> | undefined>;
	yAxis: HeatmapYAxis;
	row: number;
	column: number;
	yAxisUnit?: string;
	decimalPrecision?: PrecisionOption;
}): TooltipRow[] {
	const formatBucketValue = createBucketValueFormatter(
		yAxisUnit,
		decimalPrecision,
	);
	const rows: TooltipRow[] = [];
	for (let offset = NEIGHBOUR_SPAN; offset >= -NEIGHBOUR_SPAN; offset -= 1) {
		const index = row + offset;
		const bucket = yAxis.rows[index];
		if (!bucket) {
			continue;
		}
		// Labels are not unique: two boundaries can round to the same text.
		rows.push({
			id: `bucket-${index}`,
			label: formatRowLabel(bucket, formatBucketValue),
			value: formatCount(counts[index]?.[column] ?? null),
			active: offset === 0,
		});
	}
	return rows;
}

/** Each enabled group's share of the cell, largest first. A group that
 *  contributed nothing is still listed: that is an answer. */
export function buildContributionRows({
	series,
	timestamp,
	row,
	color,
}: {
	/** Only the groups the legend has enabled; they are what the cell sums. */
	series: HeatmapSeries[];
	/** Column start, in seconds. */
	timestamp: number;
	row: number;
	/** The grid's one colour; there is no per-series hue. */
	color: string;
}): TooltipRow[] {
	const counted = series.map((entry) => {
		const point = entry.points.find((item) => item.timestamp === timestamp);
		return { label: entry.label, count: point?.counts[row] ?? 0 };
	});
	const total = counted.reduce((sum, entry) => sum + entry.count, 0);
	return counted
		.sort((a, b) => b.count - a.count)
		.map((entry) => ({
			id: `group-${entry.label}`,
			label: entry.label,
			value: formatCount(entry.count),
			color,
			extra: formatShare(total > 0 ? entry.count / total : 0),
		}));
}

export interface HeatmapTooltipArgs {
	uPlotInstance: uPlot;
	yAxis: HeatmapYAxis;
	/** Column width in seconds. */
	step: number;
	series: HeatmapSeries[];
	/** Groups the legend has enabled; the cell sums exactly these. */
	visibleGroups: string[];
	/** Same colour the legend and the densest cells use. */
	groupColor: string;
	/** What the bucket axis measures, e.g. `Traces · duration_nano`. */
	bucketLabel?: string;
	yAxisUnit?: string;
	decimalPrecision?: PrecisionOption;
	timezone: string;
	hint?: string;
}

/**
 * The cell's identity, then whichever question the panel state leaves open: which
 * group, for a cell summed across several; how the bucket compares, for one series.
 */
export function buildHeatmapTooltip({
	uPlotInstance,
	yAxis,
	step,
	series,
	visibleGroups,
	groupColor,
	bucketLabel,
	yAxisUnit,
	decimalPrecision,
	timezone,
	hint,
}: HeatmapTooltipArgs): TooltipModel | null {
	const cell = resolveHoveredCell(uPlotInstance, yAxis, step);
	if (!cell) {
		return null;
	}
	const visible = series.filter((entry) => visibleGroups.includes(entry.label));
	// A single enabled group out of several means the legend has isolated it.
	const isolated = series.length > 1 && visible.length === 1 ? visible[0] : null;
	const bucket = yAxis.rows[cell.row];

	const section =
		visible.length > 1
			? {
					id: 'contribution',
					columns: ['Group', 'Contribution'] as [string, string],
					rows: buildContributionRows({
						series: visible,
						timestamp: cell.timestamp,
						row: cell.row,
						color: groupColor,
					}),
				}
			: {
					id: 'buckets',
					rows: buildBucketRows({
						counts: uPlotInstance.data.slice(1) as Array<
							ArrayLike<number | null> | undefined
						>,
						yAxis,
						row: cell.row,
						column: cell.column,
						yAxisUnit,
						decimalPrecision,
					}),
				};

	return {
		header: {
			title: formatColumnRange({ start: cell.timestamp, step, timezone }),
			subtitle: bucketLabel,
			filter: isolated ? { label: isolated.label, color: groupColor } : undefined,
		},
		summary: {
			label: bucket
				? formatRowLabel(
						bucket,
						createBucketValueFormatter(yAxisUnit, decimalPrecision),
					)
				: '',
			value: formatCount(cell.count),
		},
		sections: [section],
		footer: hint ? { hint } : undefined,
	};
}
