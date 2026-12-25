// Shared by the panel kinds that render record rows in a table (Table, List):
// page sizing from the measured panel, and the header search-box row filter.

// Table row / header / pagination heights (px), used to estimate how many rows
// fit the panel so each page roughly fills the available space.
const ROW_HEIGHT = 39;
const HEADER_HEIGHT = 39;
const PAGINATION_HEIGHT = 56;

export const MIN_PAGE_SIZE = 10;

/**
 * Derives the table's page size from the panel's measured height: reserve the
 * header + pagination, then fit whole rows into what's left (never fewer than
 * MIN_PAGE_SIZE). Before the panel is measured (`height` 0), fall back to the
 * minimum page size.
 */
export function computePageSize(height: number): number {
	const body = height - HEADER_HEIGHT - PAGINATION_HEIGHT;
	return Math.max(MIN_PAGE_SIZE, Math.floor(body / ROW_HEIGHT));
}

/**
 * Client-side row filter for the header search box (V1 parity): keeps a row when
 * any cell's stringified value contains `term`, case-insensitively. The synthetic
 * row `key` is skipped so row indices never match. An empty term is a no-op and
 * returns the original array (stable reference for memoization).
 */
export function filterTableRows<T extends Record<string, unknown>>(
	rows: T[],
	term: string,
): T[] {
	const needle = term.trim().toLowerCase();
	if (!needle) {
		return rows;
	}
	return rows.filter((row) =>
		Object.entries(row).some(
			([key, value]) =>
				key !== 'key' && String(value).toLowerCase().includes(needle),
		),
	);
}
