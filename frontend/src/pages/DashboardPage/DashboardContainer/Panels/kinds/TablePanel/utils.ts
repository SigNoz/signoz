/** A group cell's value as a filter takes it; undefined for an empty cell, which `Number` would read as 0. */
export function toFilterValue(
	value: unknown,
): string | number | boolean | undefined {
	return typeof value === 'string' ||
		typeof value === 'number' ||
		typeof value === 'boolean'
		? value
		: undefined;
}
