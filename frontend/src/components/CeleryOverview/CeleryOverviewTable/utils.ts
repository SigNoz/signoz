import get from 'api/browser/localstorage/get';
import remove from 'api/browser/localstorage/remove';
import { setColumnOrder } from 'components/TanStackTableView/useColumnStore';
import type { SortState } from 'components/TanStackTableView/types';
import { LOCALSTORAGE } from 'constants/localStorage';

import type { RowData } from './CeleryOverviewTable';
import { COLUMN_STORAGE_KEY, NUMERIC_COLUMN_IDS } from './constants';

const includesText = (value: string | number, search: string): boolean =>
	value.toString().toLowerCase().includes(search.toLowerCase());

export function filterRows(
	rows: RowData[],
	searchText: string,
	columnFilters: Record<string, string>,
): RowData[] {
	const filters = Object.entries(columnFilters).filter(([, value]) => value);

	return rows.filter(
		(row) =>
			(!searchText ||
				Object.values(row).some(
					(value) => value !== undefined && includesText(value, searchText),
				)) &&
			filters.every(([id, value]) => includesText(row[id], value)),
	);
}

export function sortRows(
	rows: RowData[],
	orderBy: SortState | null,
): RowData[] {
	if (!orderBy) {
		return rows;
	}

	const { columnName, order } = orderBy;
	const direction = order === 'asc' ? 1 : -1;
	const isNumeric = NUMERIC_COLUMN_IDS.has(columnName);

	return [...rows].sort(
		(a, b) =>
			direction *
			(isNumeric
				? Number(a[columnName]) - Number(b[columnName])
				: String(a[columnName]).localeCompare(String(b[columnName]))),
	);
}

/** Moves the column order saved by the antd table into the TanStack column store. */
export function migrateColumnOrder(): void {
	const saved = get(LOCALSTORAGE.CELERY_OVERVIEW_COLUMNS);
	if (!saved) {
		return;
	}

	try {
		const columns = JSON.parse(saved) as { key?: string; dataIndex?: string }[];
		const order = columns
			.map((column) => column.key ?? column.dataIndex)
			.filter((id): id is string => Boolean(id));
		if (order.length > 0) {
			setColumnOrder(COLUMN_STORAGE_KEY, order);
		}
	} catch (error) {
		console.error('Could not migrate the saved column order', error);
	}

	remove(LOCALSTORAGE.CELERY_OVERVIEW_COLUMNS);
}
