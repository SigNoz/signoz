import type { PieSlice } from 'lib/visualization/charts/types';

/**
 * A slice's identity across refreshes: its label, since the slice object is
 * rebuilt. A generated grouped slice keys apart from a source slice that happens
 * to share its label, such as one named Other.
 */
export function sliceHitKey(slice: PieSlice): string {
	return slice.groupedMembers
		? `grouped:${slice.label}`
		: `slice:${slice.label}`;
}
