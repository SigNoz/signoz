import type { TooltipRow } from './types';

/** Whether a row's label contains the search, ignoring case and outer spaces. */
export function matchesQuery(row: TooltipRow<unknown>, query: string): boolean {
	const needle = query.trim().toLowerCase();
	return needle === '' || row.label.toLowerCase().includes(needle);
}
