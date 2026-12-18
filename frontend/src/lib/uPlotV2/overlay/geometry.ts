import type { OverlayHitArea } from './types';

const inRect = (
	{ left, right, top, bottom }: OverlayHitArea['badges'][number],
	x: number,
	y: number,
): boolean => x >= left && x <= right && y >= top && y <= bottom;

/**
 * The group under `(x, y)`: one whose badge it is over, else the point nearest
 * `x` within `tolerance`, else the range it is inside. `null` when none is.
 */
export function resolveOverlayHit(
	areas: OverlayHitArea[],
	x: number,
	y: number,
	tolerance: number,
): number | null {
	const badgeIndex = areas.findIndex(({ badges }) =>
		badges.some((badge) => inRect(badge, x, y)),
	);
	if (badgeIndex !== -1) {
		return badgeIndex;
	}
	let nearest: number | null = null;
	let nearestDistance = tolerance;
	areas.forEach((area, index) => {
		if (area.span) {
			return;
		}
		const distance = Math.abs(area.x - x);
		if (distance <= nearestDistance) {
			nearest = index;
			nearestDistance = distance;
		}
	});
	if (nearest !== null) {
		return nearest;
	}
	const rangeIndex = areas.findIndex(
		({ span }) => span && x >= span[0] && x <= span[1],
	);
	return rangeIndex === -1 ? null : rangeIndex;
}

/**
 * Stacks badges into rows so none overlap: each goes in the first row whose
 * last badge ends before it starts. Input and output are in the same pixel space.
 */
export function layoutBadgeRows(
	badges: Array<{ x: number; width: number }>,
	gap: number,
): number[] {
	const rowEnds: number[] = [];
	const order = badges
		.map((badge, index) => ({ ...badge, index }))
		.sort((a, b) => a.x - b.x);
	const rows = new Array<number>(badges.length).fill(0);

	order.forEach(({ x, width, index }) => {
		let row = rowEnds.findIndex((end) => x >= end + gap);
		if (row === -1) {
			row = rowEnds.length;
			rowEnds.push(0);
		}
		rowEnds[row] = x + width;
		rows[index] = row;
	});

	return rows;
}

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
	points: PositionedPoint<T>[];
	isCluster: boolean;
}

/**
 * Points at the same value always stack: no zoom can separate them. With a cluster
 * threshold, stacks within it of the first stack in a group then merge too; those
 * split again as the plot zooms. Input must be sorted by value.
 */
export function groupPoints<T>(
	points: PositionedPoint<T>[],
	clusterPx?: number,
): PointGroup<T>[] {
	const stacks: Array<{
		value: number;
		px: number;
		points: PositionedPoint<T>[];
	}> = [];
	points.forEach((point) => {
		const current = stacks[stacks.length - 1];
		if (current && current.value === point.value) {
			current.points.push(point);
		} else {
			stacks.push({ value: point.value, px: point.px, points: [point] });
		}
	});

	const clusters: Array<{
		firstPx: number;
		points: PositionedPoint<T>[];
		stackCount: number;
	}> = [];
	stacks.forEach((stack) => {
		const current = clusters[clusters.length - 1];
		if (
			current &&
			clusterPx !== undefined &&
			stack.px - current.firstPx <= clusterPx
		) {
			current.points.push(...stack.points);
			current.stackCount += 1;
		} else {
			clusters.push({
				firstPx: stack.px,
				points: [...stack.points],
				stackCount: 1,
			});
		}
	});

	return clusters.map(({ points: members, stackCount }) => ({
		// Encoded, not joined: a stack of `a` and `b` must not match a mark named `a+b`.
		key: JSON.stringify(members.map((point) => point.key)),
		px: members.reduce((sum, point) => sum + point.px, 0) / members.length,
		points: members,
		isCluster: stackCount > 1,
	}));
}
