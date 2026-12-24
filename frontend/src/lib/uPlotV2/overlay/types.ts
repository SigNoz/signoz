import type { UPlotConfigBuilder } from '../config/UPlotConfigBuilder';
import type { Hit } from '../interaction/types';

/** A mark at one x value: a deployment, a percentile. */
export interface OverlayPoint<T = unknown> {
	key: string;
	at: number;
	/** Any CSS colour; defaults to the foreground token. */
	color?: string;
	/** Carried on the hit. */
	data: T;
}

/** A band between two x values: an alert, a downtime. */
export interface OverlayRange<T = unknown> {
	key: string;
	from: number;
	to: number;
	color?: string;
	data: T;
}

export type OverlayItem<T = unknown> = OverlayPoint<T> | OverlayRange<T>;

/** Items drawn as one: a stack shares an x value, a cluster shares screen space. */
export interface OverlayGroup<T = unknown> {
	members: T[];
	/** Members at different values, merged because they were too close on screen. */
	isCluster: boolean;
}

export type OverlayHit<K extends string, T> = Hit<K, OverlayGroup<T>>;

export interface OverlayLayerProps<K extends string, T> {
	config: UPlotConfigBuilder;
	/** The hit kind these items emit. */
	kind: K;
	items: OverlayItem<T>[];
	/** Badge text for an item or group; omitted or empty, the badge is a diamond. */
	label?: (members: T[]) => string | undefined;
	/** Points closer than this on screen merge into one, as a cluster. Off by
	 *  default; points at the same value always merge, as a stack. */
	clusterPx?: number;
	/** Dims the plot while an item is hovered; the axes stay. */
	shouldDimOnHover?: boolean;
	/** CSS px either side of a point that still hover it. */
	hitTolerancePx?: number;
}

export interface HitRect {
	left: number;
	right: number;
	top: number;
	bottom: number;
}

/** A drawn group's hover targets, in CSS px relative to the plot area. */
export interface OverlayHitArea {
	x: number;
	/** A range's extent; a point has none. */
	span?: [number, number];
	badges: HitRect[];
}

export interface Size {
	width: number;
	height: number;
}

/** One drawn element: a point, a stack or cluster of points, or a range. */
export interface DrawnGroup<T> {
	key: string;
	px: number;
	/** A range's extent on screen. */
	span?: [number, number];
	members: Array<OverlayItem<T>>;
	isCluster: boolean;
}

/** A point placed on screen. */
export interface PositionedPoint<T> {
	key: string;
	value: number;
	px: number;
	color?: string;
	data: T;
}

export interface PointGroup<T> {
	key: string;
	px: number;
	members: PositionedPoint<T>[];
	isCluster: boolean;
}
