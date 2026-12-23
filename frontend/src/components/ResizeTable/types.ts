import type { CSSProperties, Key, ReactNode } from 'react';
import type { TableRowProps } from 'components/TanStackTableView';

type ColumnWidths = Record<string, number>;

export type ColumnSortOrder = 'ascend' | 'descend' | null;

export interface ColumnFilterDropdownProps {
	selectedKeys: Key[];
	setSelectedKeys(selectedKeys: Key[]): void;
	/** Applies the selected keys. Closes the dropdown unless told otherwise. */
	confirm(options?: { closeDropdown: boolean }): void;
	/** Empties the selected keys. The rows change once `confirm` runs. */
	clearFilters?(options?: { confirm?: boolean; closeDropdown?: boolean }): void;
	close(): void;
	visible: boolean;
}

// Callbacks are methods so a caller can narrow the cell value or the filter
// value to the type its column holds.
export interface ResizeTableColumn<T> {
	key?: Key;
	title?: ReactNode;
	/** Property of the row the cell shows. Widths are stored under this name. */
	dataIndex?: string;
	/** A number of pixels makes the column resizable. */
	width?: number | string;
	ellipsis?: boolean | { showTitle?: boolean };
	render?(value: unknown, record: T, index: number): ReactNode;
	/** `true` reports the sort through `onChange` and leaves the rows alone. */
	sorter?: boolean | ((a: T, b: T) => number);
	/** Controls the sort. Set it on every sortable column, or on none. */
	sortOrder?: ColumnSortOrder;
	defaultSortOrder?: ColumnSortOrder;
	filterDropdown?(props: ColumnFilterDropdownProps): ReactNode;
	/** Rows are kept when any of the selected keys returns `true`. */
	onFilter?(value: Key, record: T): boolean;
	onFilterDropdownOpenChange?(visible: boolean): void;
}

export interface ResizeTablePagination {
	current?: number;
	pageSize?: number;
	defaultPageSize?: number;
	/** Set it above the number of rows when the server paginates. */
	total?: number;
	/** Shown by default above 50 rows. */
	showSizeChanger?: boolean;
	showTotal?(total: number, range: [number, number]): ReactNode;
	align?: 'start' | 'end';
	onChange?(page: number, pageSize: number): void;
}

export interface ResizeTableSorterResult<T> {
	columnKey?: Key;
	field?: string;
	order?: 'ascend' | 'descend';
	column?: ResizeTableColumn<T>;
}

export interface ResizeTableProps<T extends object> {
	columns?: ResizeTableColumn<T>[];
	dataSource?: readonly T[];
	/** Property that identifies a row, or a function that returns it. Default: `key` */
	rowKey?: string | ((record: T) => Key);
	loading?: boolean | { spinning?: boolean };
	/** Rendered above the table */
	title?: () => ReactNode;
	showHeader?: boolean;
	size?: 'small' | 'middle' | 'large';
	/** `y` limits the height of the table. The columns always scroll sideways. */
	scroll?: { y?: number };
	/** Fills the parent and scrolls the rows under the header. */
	sticky?: boolean;
	/** Renders only the rows in view. Needs `scroll.y`. */
	virtual?: boolean;
	locale?: { emptyText?: ReactNode };
	pagination?: false | ResizeTablePagination;
	onChange?(
		pagination: { current?: number; pageSize?: number; total?: number },
		filters: Record<string, Key[] | null>,
		sorter: ResizeTableSorterResult<T>,
	): void;
	onRow?(record: T, index?: number): TableRowProps;
	className?: string;
	rootClassName?: string;
	style?: CSSProperties;
	'data-testid'?: string;
	/**
	 * Pre-resolved column widths for this table, keyed by column dataIndex.
	 * Use this to apply persisted widths on mount (e.g. from widget.columnWidths).
	 * Do NOT pass a value that updates reactively on every resize — that creates a
	 * feedback loop. Pass only stable / persisted values.
	 */
	columnWidths?: ColumnWidths;
	/**
	 * Called (debounced) whenever the user finishes resizing a column.
	 * The widths object contains all current column widths keyed by dataIndex.
	 * Intended for persisting widths to an external store (e.g. dashboard context
	 * staging buffer). The caller owns the storage; ResizeTable does not read back
	 * whatever is written here.
	 */
	onColumnWidthsChange?: (widths: ColumnWidths) => void;
}
