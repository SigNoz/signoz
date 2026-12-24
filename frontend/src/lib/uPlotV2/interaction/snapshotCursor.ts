import type uPlot from 'uplot';

import type { CursorSnapshot } from './types';

export function areIdxsEqual(
	a: ReadonlyArray<number | null> | null,
	b: ReadonlyArray<number | null> | null,
): boolean {
	return (
		a === b ||
		(a != null &&
			b != null &&
			a.length === b.length &&
			a.every((idx, i) => idx === b[i]))
	);
}

/** Keeps the previous `idxs` array when nothing in it moved, so a pixel move
 *  that stays on the same points is a cheap change for subscribers. */
export function snapshotCursor(
	u: uPlot,
	viaSync: boolean,
	previous: CursorSnapshot | null,
): CursorSnapshot {
	const { left = -10, top = -10, idx = null } = u.cursor;
	const raw = u.cursor.idxs ?? [];
	const idxs =
		previous && areIdxsEqual(previous.idxs, raw) ? previous.idxs : [...raw];
	return { left, top, idx, idxs, viaSync };
}
