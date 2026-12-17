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
