import get from 'api/browser/localstorage/get';
import set from 'api/browser/localstorage/set';

import { getPreferredPageSize } from './usePreferredPageSize.store';

const getStorageKey = (tableKey: string): string =>
	`@signoz/table-columns/${tableKey}-fitted-page-size`;

/** The page size that last fitted a table, known before its container is measured. */
export function getFittedPageSize(tableKey: string): number | null {
	const stored = Number.parseInt(get(getStorageKey(tableKey)) ?? '', 10);
	return Number.isNaN(stored) ? null : stored;
}

export function rememberFittedPageSize(
	tableKey: string,
	pageSize: number,
): void {
	set(getStorageKey(tableKey), String(pageSize));
}

/** The page size a table opens on when its URL names none. */
export function getInitialPageSize(tableKey: string, fallback: number): number {
	return (
		getPreferredPageSize(tableKey) ?? getFittedPageSize(tableKey) ?? fallback
	);
}
