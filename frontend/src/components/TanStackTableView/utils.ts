import type { CSSProperties, ReactNode } from 'react';
import type { ColumnDef } from '@tanstack/react-table';

import { RowKeyData, SortState, TableColumnDef } from './types';
import type { ComboboxItemType } from '@signozhq/ui/combobox';

const DEFAULT_MIN_WIDTH = 192; // 12rem * 16px

/**
 * Parse a numeric pixel value from a number or string (e.g., 200 or "200px").
 * Returns undefined for non-pixel strings like "100%" or "10rem".
 */
const parsePixelValue = (
	value: number | string | undefined,
): number | undefined => {
	if (value == null) {
		return undefined;
	}
	if (typeof value === 'number') {
		return value;
	}
	// Only parse pixel values, ignore %, rem, em, etc.
	const match = /^(\d+(?:\.\d+)?)px$/.exec(value);
	return match ? parseFloat(match[1]) : undefined;
};

// A share such as `10%` already divides the whole table, so nothing is left to fill.
const isPartialPercent = (width?: number | string): boolean =>
	typeof width === 'string' && /^(?!100%)[\d.]+%$/.test(width);

export const getColumnWidthStyle = <TData>(
	column: TableColumnDef<TData>,
	/** Persisted width from user resizing (overrides defined width) */
	persistedWidth?: number,
	/** Fills the spare width, unless its own width is a share of the table */
	isLastColumn?: boolean,
): CSSProperties => {
	if (
		isLastColumn &&
		column?.width?.ignoreLastColumnFill !== true &&
		!isPartialPercent(column?.width?.default)
	) {
		return {
			width: '100%',
			minWidth: persistedWidth ?? column?.width?.fixed ?? column?.width?.min,
		};
	}

	const { width } = column;
	if (!width) {
		return {
			width: persistedWidth ?? DEFAULT_MIN_WIDTH,
			minWidth: DEFAULT_MIN_WIDTH,
		};
	}
	if (width.fixed != null) {
		return {
			width: width.fixed,
			minWidth: width.fixed,
			maxWidth: width.fixed,
		};
	}
	return {
		width: persistedWidth ?? width.default ?? width.min,
		minWidth:
			width.min ??
			(isPartialPercent(width.default) ? undefined : DEFAULT_MIN_WIDTH),
		maxWidth: width.max,
	};
};

/**
 * Index of the column that fills spare width: the last one, or the one before
 * it when the last sets `width.passLastColumnFill`.
 */
export const getFillColumnIndex = <TData>(
	columns: (TableColumnDef<TData> | undefined)[],
): number => {
	const lastIndex = columns.length - 1;
	return columns[lastIndex]?.width?.passLastColumnFill
		? lastIndex - 1
		: lastIndex;
};

export const isSkeletonRow = (row: unknown): boolean => {
	const r = row as Record<string, unknown>;
	return typeof r?.id === 'string' && r.id.startsWith('skeleton-');
};

const buildAccessorFn = <TData>(
	colDef: TableColumnDef<TData>,
): ((row: TData) => unknown) => {
	return (row: TData): unknown => {
		// Skip accessor for skeleton rows to avoid errors with missing properties
		if (isSkeletonRow(row)) {
			return undefined;
		}
		if (colDef.accessorFn) {
			return colDef.accessorFn(row);
		}
		if (colDef.accessorKey) {
			return (row as Record<string, unknown>)[colDef.accessorKey];
		}
		return undefined;
	};
};

export function buildTanstackColumnDef<TData, TItemKey = string>(
	colDef: TableColumnDef<TData>,
	isRowActive?: (row: TData) => boolean,
	getRowKeyData?: (index: number) => RowKeyData<TItemKey> | undefined,
): ColumnDef<TData> {
	const isFixed = colDef.width?.fixed != null;
	const headerFn =
		typeof colDef.header === 'function' ? colDef.header : undefined;

	// Extract numeric size/minSize/maxSize for TanStack's resize behavior
	// This ensures TanStack's internal resize state stays in sync with CSS constraints
	let size: number | undefined;
	let minSize: number | undefined;
	let maxSize: number | undefined;

	const fixedWidth = parsePixelValue(colDef.width?.fixed);
	if (isFixed && fixedWidth != null) {
		size = fixedWidth;
		minSize = fixedWidth;
		maxSize = fixedWidth;
	} else {
		// Match the logic in getColumnWidthStyle for initial size
		const defaultSize = parsePixelValue(colDef.width?.default);
		const minWidth = parsePixelValue(colDef.width?.min) ?? DEFAULT_MIN_WIDTH;
		size = defaultSize ?? minWidth;
		minSize = minWidth;
		maxSize = parsePixelValue(colDef.width?.max);
	}

	return {
		id: colDef.id,
		size,
		minSize,
		maxSize,
		header:
			typeof colDef.header === 'string'
				? colDef.header
				: (): ReactNode => headerFn?.() ?? null,
		accessorFn: buildAccessorFn(colDef),
		enableResizing: colDef.enableResize !== false && !isFixed,
		enableSorting: colDef.enableSort === true,
		cell: ({ row, getValue }): ReactNode => {
			const rowData = row.original;
			const keyData = getRowKeyData?.(row.index);
			return colDef.cell({
				row: rowData,
				value: getValue() as TData[any],
				isActive: isRowActive?.(rowData) ?? false,
				rowIndex: row.index,
				rowId: row.id,
				isExpanded: row.getIsExpanded(),
				canExpand: row.getCanExpand(),
				toggleExpanded: (): void => {
					row.toggleExpanded();
				},
				groupMeta: keyData?.groupMeta,
			});
		},
	};
}

const DEFAULT_PAGE_SIZES = [10, 20, 30, 50, 100];

export function buildPageSizeItems(
	calculatedSize?: number | null,
): ComboboxItemType[] {
	const items: ComboboxItemType[] = [];

	if (calculatedSize) {
		items.push({
			type: 'item',
			value: calculatedSize.toString(),
			label: `Auto (${calculatedSize})`,
			displayValue: calculatedSize.toString(),
		});
	}

	for (const size of DEFAULT_PAGE_SIZES) {
		if (size !== calculatedSize) {
			items.push({
				type: 'item',
				value: size.toString(),
				label: size.toString(),
				displayValue: size.toString(),
			});
		}
	}

	return items;
}

export function getAriaSort(
	isSortable: boolean,
	direction: SortState['order'] | null,
): 'ascending' | 'descending' | 'none' | undefined {
	if (!isSortable) {
		return undefined;
	}
	if (!direction) {
		return 'none';
	}
	return direction === 'asc' ? 'ascending' : 'descending';
}
