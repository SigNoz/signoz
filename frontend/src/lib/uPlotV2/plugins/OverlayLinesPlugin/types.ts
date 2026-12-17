import type uPlot from 'uplot';

import type { TooltipHit } from '../TooltipPlugin/types';

/** A vertical line over the plot, on the x scale. */
export interface OverlayLine<T = unknown> {
	key: string;
	value: number;
	/** Badge text; omitted, the badge is a diamond. */
	label?: string;
	/** Any CSS colour; defaults to the foreground token. */
	color?: string;
	/** Carried on the hit. */
	data: T;
}

export interface OverlayLinesOptions<K extends string, T> {
	/** The hit kind the chart declares for these lines. */
	kind: K;
	lines: OverlayLine<T>[];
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
	/** The line under the cursor, as the chart's hit resolver reports it. */
	resolveHit: (u: uPlot) => TooltipHit<K, T> | null;
	/** Replaces the lines; the plot redraws on its own next frame. */
	setLines: (lines: OverlayLine<T>[]) => void;
}

export interface HitRect {
	left: number;
	right: number;
	top: number;
	bottom: number;
}

/** A drawn line's hover targets, in CSS px relative to the plot area. */
export interface OverlayLineHitArea {
	x: number;
	badges: HitRect[];
}
