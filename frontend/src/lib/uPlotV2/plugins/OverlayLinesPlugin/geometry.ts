import type { OverlayLineHitArea } from './types';

/**
 * The line under `(x, y)`: one whose badge it is over, else the line nearest
 * `x` within `tolerance`. `null` when none is.
 */
export function resolveLineHit(
	areas: OverlayLineHitArea[],
	x: number,
	y: number,
	tolerance: number,
): number | null {
	const badgeIndex = areas.findIndex(({ badges }) =>
		badges.some(
			(badge) =>
				x >= badge.left && x <= badge.right && y >= badge.top && y <= badge.bottom,
		),
	);
	if (badgeIndex !== -1) {
		return badgeIndex;
	}
	let nearest: number | null = null;
	let nearestDistance = tolerance;
	areas.forEach((area, index) => {
		const distance = Math.abs(area.x - x);
		if (distance <= nearestDistance) {
			nearest = index;
			nearestDistance = distance;
		}
	});
	return nearest;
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

export interface PositionedLine<T> {
	key: string;
	value: number;
	px: number;
	color?: string;
	data: T;
}

export interface LineGroup<T> {
	key: string;
	px: number;
	lines: PositionedLine<T>[];
	isCluster: boolean;
}

/**
 * Lines at the same value always stack: no zoom can separate them. With a cluster
 * threshold, stacks within it of the first stack in a group then merge too; those
 * split again as the plot zooms. Input must be sorted by value.
 */
export function groupLines<T>(
	lines: PositionedLine<T>[],
	clusterPx?: number,
): LineGroup<T>[] {
	const stacks: Array<{
		value: number;
		px: number;
		lines: PositionedLine<T>[];
	}> = [];
	lines.forEach((line) => {
		const current = stacks[stacks.length - 1];
		if (current && current.value === line.value) {
			current.lines.push(line);
		} else {
			stacks.push({ value: line.value, px: line.px, lines: [line] });
		}
	});

	const clusters: Array<{
		firstPx: number;
		lines: PositionedLine<T>[];
		stackCount: number;
	}> = [];
	stacks.forEach((stack) => {
		const current = clusters[clusters.length - 1];
		if (
			current &&
			clusterPx !== undefined &&
			stack.px - current.firstPx <= clusterPx
		) {
			current.lines.push(...stack.lines);
			current.stackCount += 1;
		} else {
			clusters.push({ firstPx: stack.px, lines: [...stack.lines], stackCount: 1 });
		}
	});

	return clusters.map(({ lines: members, stackCount }) => ({
		key: members.map((line) => line.key).join('+'),
		px: members.reduce((sum, line) => sum + line.px, 0) / members.length,
		lines: members,
		isCluster: stackCount > 1,
	}));
}
