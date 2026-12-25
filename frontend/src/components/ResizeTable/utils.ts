import { isValidElement, type Key, type ReactNode } from 'react';
import { getColumnWidth } from 'lib/query/createTableColumnsFromQuery';

import type { ResizeTableColumn, ResizeTableProps } from './types';

/**
 * What a column needs from the table itself. Anything that changes it rebuilds the
 * table columns, so cell and header content stay out of it.
 */
export interface ColumnShape {
	id: string;
	dataIndex?: string;
	/** Undefined when the title is an element */
	textTitle?: string;
	width?: number | string;
	isSortable: boolean;
	hasFilter: boolean;
}

export interface SortValue {
	id: string;
	order: 'ascend' | 'descend';
}

export type FilterValues = Record<string, Key[]>;

export const getColumnKey = <T>(
	column: ResizeTableColumn<T>,
	id: string,
): Key => column.key ?? column.dataIndex ?? id;

export function getColumnShapes<T>(
	columns: ResizeTableColumn<T>[],
	columnWidths: Record<string, number> | undefined,
): ColumnShape[] {
	const usedIds = new Set<string>();

	return columns.map((column, index) => {
		const { dataIndex, key, title } = column;
		const candidates = [dataIndex, key, `${dataIndex ?? 'column'}-${index}`]
			.filter((candidate) => candidate !== undefined && candidate !== '')
			.map(String);
		const id =
			candidates.find((candidate) => !usedIds.has(candidate)) ?? String(index);
		usedIds.add(id);

		const storedWidth =
			dataIndex && columnWidths
				? getColumnWidth(dataIndex, columnWidths)
				: undefined;

		return {
			id,
			dataIndex,
			textTitle: typeof title === 'string' ? title : undefined,
			width: storedWidth || column.width,
			isSortable: Boolean(column.sorter),
			hasFilter: Boolean(column.filterDropdown),
		};
	});
}

export function getInitialSort<T>(
	columns: ResizeTableColumn<T>[],
	shapes: ColumnShape[],
): SortValue | null {
	const index = columns.findIndex(
		(column) => column.sorter && column.defaultSortOrder,
	);
	const order = columns[index]?.defaultSortOrder;
	return order ? { id: shapes[index].id, order } : null;
}

/** The sort the columns ask for, or undefined when no column controls it. */
export function getControlledSort<T>(
	columns: ResizeTableColumn<T>[],
	shapes: ColumnShape[],
): SortValue | null | undefined {
	if (!columns.some((column) => column.sortOrder !== undefined)) {
		return undefined;
	}
	const index = columns.findIndex((column) => column.sortOrder);
	const order = columns[index]?.sortOrder;
	return order ? { id: shapes[index].id, order } : null;
}

export function filterRows<T>(
	rows: readonly T[],
	columnsById: Map<string, ResizeTableColumn<T>>,
	filters: FilterValues,
): readonly T[] {
	return Object.entries(filters).reduce<readonly T[]>(
		(remaining, [id, keys]) => {
			const column = columnsById.get(id);
			if (!column?.onFilter || keys.length === 0) {
				return remaining;
			}
			return remaining.filter((row) =>
				keys.some((key) => column.onFilter?.(key, row)),
			);
		},
		rows,
	);
}

export function sortRows<T>(
	rows: readonly T[],
	columnsById: Map<string, ResizeTableColumn<T>>,
	sort: SortValue | null,
): readonly T[] {
	const sorter = sort && columnsById.get(sort.id)?.sorter;
	if (typeof sorter !== 'function') {
		return rows;
	}
	const direction = sort?.order === 'descend' ? -1 : 1;
	return [...rows].sort((a, b) => direction * sorter(a, b));
}

/** The rows of the page. Fewer rows than `total` means the server paginated them. */
export function getPageRows<T>(
	rows: readonly T[],
	{ page, pageSize, total }: { page: number; pageSize: number; total: number },
): T[] {
	if (rows.length < total && rows.length <= pageSize) {
		return [...rows];
	}
	return rows.slice((page - 1) * pageSize, page * pageSize);
}

export function getRowKey<T extends object>(
	row: T,
	rowKey: ResizeTableProps<T>['rowKey'],
): string {
	const key: unknown =
		typeof rowKey === 'function'
			? rowKey(row)
			: Reflect.get(row, rowKey ?? 'key');
	return key === undefined || key === null ? '' : String(key);
}

export function toCellContent(value: unknown): ReactNode {
	if (typeof value === 'string' || typeof value === 'number') {
		return value;
	}
	if (Array.isArray(value)) {
		return value.map(toCellContent);
	}
	return isValidElement(value) ? value : null;
}
