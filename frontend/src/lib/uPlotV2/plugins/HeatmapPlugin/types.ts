import type { TooltipHit } from '../TooltipPlugin/types';

/** Row-height distribution of the bucket axis. */
export enum HeatmapAxisScale {
	/** Whichever of the three below the boundaries admit: log when they are all
	 *  positive or sit above a zero, symmetric log when they reach below it,
	 *  linear when they are all zero. The choice is a property of the data, so
	 *  this is the default. */
	Auto = 'auto',
	Linear = 'linear',
	/** Plain log10. A boundary at or below zero has no logarithm, so it is pinned
	 *  one bucket below the smallest positive one — see `resolveHeatmapYAxis`. */
	Log = 'log',
	/** Linear within ±the smallest non-zero boundary, logarithmic beyond,
	 *  mirrored across zero. The scale for boundaries that straddle zero. */
	Symlog = 'symlog',
}

export interface HeatmapSeriesPoint {
	/** Column start, in seconds. */
	timestamp: number;
	/** One per bucket row, lowest first. `null` is "no data", never `0`. */
	counts: Array<number | null>;
}

export interface HeatmapSeriesLabel {
	key: string;
	value: string;
}

export interface HeatmapSeries {
	/** Group label, as the legend and the tooltip name it. Empty when there is no
	 *  grouping. */
	label: string;
	points: HeatmapSeriesPoint[];
}

/** Counts pivoted into rows and aligned to one column axis. Internal to the
 *  chart, which resolves it from `buckets` and `series`. */
export interface HeatmapGrid {
	/** Ascending. N boundaries describe N+1 rows, including the `+Inf` overflow. */
	bounds: number[];
	/** Column starts, in seconds. */
	timestamps: number[];
	/** Column width in seconds. Cells span `[timestamps[j], timestamps[j] + step)`,
	 *  and the last column has no successor to infer it from. */
	step: number;
	/** `counts[row][column]`, row 0 lowest. `null` (no data) renders hatched, `0`
	 *  at the bottom of the scale — conflating them hides an outage. */
	counts: Array<Array<number | null>>;
}

export interface HeatmapRow {
	/** Synthetic on the underflow row. */
	lower: number;
	/** Synthetic on the overflow row. */
	upper: number;
	isUnderflow: boolean;
	isOverflow: boolean;
}

/** The bucket axis in uPlot y-scale space. A log axis is log10 values on a
 *  *linear* scale, not uPlot's log distribution, so boundaries stay exactly on
 *  ticks and uPlot's decade-only label filter cannot hide them. */
export interface HeatmapYAxis {
	rows: HeatmapRow[];
	/** Row edges, ascending. Length is `rows.length + 1`. */
	edges: number[];
	/** Real bucket boundaries — one tick each. */
	splits: number[];
	/** Where the `∞` tick goes: the overflow row's upper edge, not its centre,
	 *  which would sit half a row from the last boundary and collide with it. */
	overflowSplit: number | null;
	toBucketValue: (axisValue: number) => number;
	min: number;
	max: number;
}

export interface HeatmapCell {
	row: number;
	column: number;
	count: number | null;
}

export enum HeatmapHitKind {
	Cell = 'cell',
}

export type HeatmapCellHit = TooltipHit<
	HeatmapHitKind.Cell,
	HeatmapCell & {
		/** Column start, in seconds. */
		timestamp: number;
	}
>;

export function isHeatmapHit(hit: TooltipHit): hit is HeatmapCellHit {
	return hit.kind === HeatmapHitKind.Cell;
}
