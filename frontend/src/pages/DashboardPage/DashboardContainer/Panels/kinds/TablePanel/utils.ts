/** A group cell's value as a filter takes it; undefined for an empty cell, which `Number` would read as 0. */
export function toFilterValue(value: unknown): string | number | undefined {
	if (typeof value === 'string' || typeof value === 'number') {
		return value;
	}
	return typeof value === 'boolean' ? String(value) : undefined;
}
