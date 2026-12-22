import type { PieSlice } from 'lib/visualization/charts/types';

/**
 * A slice's identity across refreshes, since the slice object is rebuilt: its
 * query, group-by values and label, as two slices may share a display label and
 * a query's value columns share the rest. A slice with neither query nor labels
 * keys on its label alone. A generated grouped slice keys apart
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
	return `slice:${JSON.stringify([slice.queryName ?? '', labels, slice.label])}`;
}
