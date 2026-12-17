import type uPlot from 'uplot';

import type { TooltipHit } from '../TooltipPlugin/types';

/** A vertical line over the plot, on the x scale. */
export interface OverlayLine<T = unknown> {
	key: string;
	value: number;
	/** Any CSS colour; defaults to the foreground token. */
	color?: string;
	/** Carried on the hit. */
	data: T;
}

/** Lines drawn as one: a stack shares a value, a cluster shares screen space. */
export interface OverlayLineGroup<T = unknown> {
	members: T[];
	/** Members at different values, merged because they were too close on screen. */
	isCluster: boolean;
}

export type OverlayLinesHit<K extends string, T> = TooltipHit<
	K,
	OverlayLineGroup<T>
>;

export interface OverlayLinesOptions<K extends string, T> {
	/** The hit kind the chart declares for these lines. */
	kind: K;
	lines: OverlayLine<T>[];
	/** Badge text for a line or group; omitted or empty, the badge is a diamond. */
	label?: (members: T[]) => string | undefined;
	/** Lines closer than this on screen merge into one, as a cluster. Off by default;
	 *  lines at the same value always merge, as a stack. */
	clusterPx?: number;
	/** CSS px either side of a line that still hover it. */
	hitTolerancePx?: number;
}

export interface OverlayLinesPlugin<K extends string, T> {
	hooks: {
		init: (u: uPlot) => void;
		draw: (u: uPlot) => void;
		setCursor: (u: uPlot) => void;
		destroy: (u: uPlot) => void;
	};
	/** The line or group under the cursor, as the chart's hit resolver reports it. */
	resolveHit: (u: uPlot) => OverlayLinesHit<K, T> | null;
	/** uPlot's series focus distance, infinite while a line is hovered so no series focuses. */
	focusDistance: NonNullable<uPlot.Cursor.Focus['dist']>;
	/** Replaces the lines; the plot redraws on its own next frame. */
	setLines: (lines: OverlayLine<T>[]) => void;
}

export interface HitRect {
	left: number;
	right: number;
	top: number;
	bottom: number;
}

/** A drawn group's hover targets, in CSS px relative to the plot area. */
export interface OverlayLineHitArea {
	x: number;
	badges: HitRect[];
}
