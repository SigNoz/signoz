import type { PieSlice } from 'lib/visualization/charts/types';

/** Grouped slices read "Other (n)"; `label` stays the key for colours and visibility. */
export function getSliceDisplayLabel(slice: PieSlice): string {
	return slice.groupedMembers
		? `${slice.label} (${slice.groupedMembers.length})`
		: slice.label;
}

/** Arc order: largest first, with a grouped slice always last so it closes the circle. */
export function compareSlices(a: PieSlice, b: PieSlice): number {
	return (
		Number(!!a.groupedMembers) - Number(!!b.groupedMembers) || b.value - a.value
	);
}

/**
 * A slice's identity across refreshes, since the slice object is rebuilt: its
 * query, group-by values and label, as two slices may share a display label and
 * a query's value columns share the rest. A slice with neither query nor labels
 * keys on its label alone. A generated grouped slice keys apart
 * from a source slice of the same name, such as one named Other.
 */
export function getSliceHitKey(slice: PieSlice): string {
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
