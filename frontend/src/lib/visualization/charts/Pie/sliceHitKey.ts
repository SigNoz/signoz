import type { PieSlice } from 'lib/visualization/charts/types';

/**
 * A slice's identity across refreshes, since the slice object is rebuilt: its
 * query and group-by values, as two slices may share a display label. A slice
 * with neither falls back to its label. A generated grouped slice keys apart
 * from a source slice of the same name, such as one named Other.
 */
export function sliceHitKey(slice: PieSlice): string {
	if (slice.groupedMembers) {
		return `grouped:${slice.label}`;
	}
	if (!slice.queryName && !slice.labels) {
		return `slice:${slice.label}`;
	}
	const labels = Object.entries(slice.labels ?? {}).sort(([a], [b]) =>
		a.localeCompare(b),
	);
	return `slice:${JSON.stringify([slice.queryName ?? '', labels])}`;
}
