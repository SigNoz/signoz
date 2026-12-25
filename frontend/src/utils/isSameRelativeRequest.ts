import type { QueryKey } from '@tanstack/react-query';

const CUSTOM_RANGE = 'custom';
const WINDOW_TOLERANCE = 0.01;

/** Query ids are generated on each visit, so they never identify a request. */
function withoutIds(part: unknown): string | undefined {
	return JSON.stringify(part, (key, value) =>
		key === 'id' ? undefined : value,
	);
}

function getWindowLength(queryKey: readonly unknown[]): number {
	const bounds = queryKey.filter(
		(part): part is number => typeof part === 'number',
	);
	return bounds.length > 0 ? Math.max(...bounds) - Math.min(...bounds) : 0;
}

/**
 * Whether two query keys ask the same question over the same relative range,
 * such as "last 30 minutes" at two moments. The window bounds are the numeric
 * parts of the key. A custom range is fixed, so it only matches itself.
 */
export function isSameRelativeRequest(a: QueryKey, b: QueryKey): boolean {
	if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
		return false;
	}
	if (a.includes(CUSTOM_RANGE)) {
		return false;
	}
	// The range label can sit next to another window, as in the home page widgets.
	const windowLength = getWindowLength(a);
	if (
		Math.abs(windowLength - getWindowLength(b)) >
		windowLength * WINDOW_TOLERANCE
	) {
		return false;
	}
	return a.every((part, index) => {
		const other: unknown = b[index];
		return typeof part === 'number'
			? typeof other === 'number'
			: withoutIds(part) === withoutIds(other);
	});
}
