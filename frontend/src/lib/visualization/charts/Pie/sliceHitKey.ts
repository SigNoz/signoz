import type { PieSlice } from 'lib/visualization/charts/types';

/** A slice's identity across refreshes: its label, since the slice object is rebuilt. */
export function sliceHitKey(slice: PieSlice): string {
	return `slice:${slice.label}`;
}
