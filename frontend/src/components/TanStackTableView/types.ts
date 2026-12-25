import {
	CSSProperties,
	Dispatch,
	HTMLAttributes,
	ReactNode,
	SetStateAction,
} from 'react';
import type {
	ColumnSizingState,
	Row as TanStackRowType,
} from '@tanstack/react-table';

export type SortState = { columnName: string; order: 'asc' | 'desc' };

/** Sets `--tanstack-plain-cell-*` on the scroll root via CSS module classes (no data attributes). */
export type CellTypographySize = 'small' | 'medium' | 'large';

export type TableCellContext<TData, TValue> = {
	row: TData;
	value: TValue;
	isActive: boolean;
	rowIndex: number;
	rowId: string;
	isExpanded: boolean;
	canExpand: boolean;
	toggleExpanded: () => void;
	/** Group metadata when row is part of a grouped view */
	groupMeta?: Record<string, string>;
};

export type RowKeyData<TItemKey = string> = {
	/** Final unique key (with duplicate suffix if needed) */
	finalKey: string;
	/** Business/selection key */
	itemKey: TItemKey;
	/** Group metadata */
	groupMeta?: Record<string, string>;
};

export type TableColumnDef<
	TData,
	TKey extends keyof TData = any,
	TValue = TData[TKey],
> = {
	id: string;
	header: string | (() => ReactNode);
	cell: (context: TableCellContext<TData, TValue>) => ReactNode;
	/** Rendered in the header before the column menu, e.g. a `ColumnHeaderFilter`. */
	headerFilter?: () => ReactNode;
	accessorKey?: TKey;
	accessorFn?: (row: TData) => TValue;
	pin?: 'left' | 'right';
	enableMove?: boolean;
	enableResize?: boolean;
	enableRemove?: boolean;
	enableSort?: boolean;
	/** Default visibility when no persisted state exists. Default: true */
	defaultVisibility?: boolean;
	/** Whether user can hide this column. Default: true */
	canBeHidden?: boolean;
	/**
	 * Visibility behavior for grouped views:
	 * - 'hidden-on-expand': Hide when rows are expanded (grouped view)
	 * - 'hidden-on-collapse': Hide when rows are collapsed (ungrouped view)
	 * - 'always-visible': Always show regardless of grouping
	 * Default: 'always-visible'
	 */
	visibilityBehavior?:
		| 'hidden-on-expand'
		| 'hidden-on-collapse'
		| 'always-visible';
	width?: {
		fixed?: number | string;
		min?: number | string;
		default?: number | string;
		max?: number | string;
		/** With `enableResize: true`, the last column can also be resized. */
		ignoreLastColumnFill?: boolean;
		/** When last, hand the fill to the previous column instead of taking it. */
		passLastColumnFill?: boolean;
	};
};

type FlatItemRow<TData> = {
	row: TanStackRowType<TData>;
	/** Read when the list was built: `row` is reused, so it always answers with the current state. */
	isExpanded: boolean;
	canExpand: boolean;
};

export type FlatItem<TData> =
	| ({ kind: 'row' } & FlatItemRow<TData>)
	| ({ kind: 'expansion' } & FlatItemRow<TData>);

export type RowClickContext = {
	isActive: boolean;
};

export type TableRowProps = HTMLAttributes<HTMLElement> & {
	'data-testid'?: string;
	'data-row-key'?: string;
};

export type TableRowContext<TData, TItemKey = string> = {
	getRowStyle?: (row: TData) => CSSProperties;
	getRowClassName?: (row: TData) => string;
	getRowTestId?: (row: TData) => string;
	getRowProps?: (row: TData) => TableRowProps;
	isRowActive?: (row: TData) => boolean;
	renderRowActions?: (row: TData) => ReactNode;
	onRowClick?: (row: TData, itemKey: TItemKey, context: RowClickContext) => void;
	/** Called when ctrl+click or cmd+click on a row */
	onRowClickNewTab?: (row: TData, itemKey: TItemKey) => void;
	/** Called once the pointer rests on a row, to load what a click opens. */
	onRowHover?: (row: TData) => void;
	renderExpandedRow?: (
		row: TData,
		rowKey: string,
		groupMeta?: Record<string, string>,
	) => ReactNode;
	/** Get key data for a row by index */
	getRowKeyData?: (index: number) => RowKeyData<TItemKey> | undefined;
	colCount: number;
	/** Identity of the column defs, for memo invalidation when they are rebuilt */
	columnDefs?: unknown;
	isDarkMode?: boolean;
	/** When set, primitive cell output (string/number/boolean) is wrapped with typography + line-clamp (see `plainTextCellLineClamp` on the table). */
	plainTextCellLineClamp?: number;
	/** Whether there's only one non-pinned column that can be removed */
	hasSingleColumn: boolean;
	/** Column order key for memo invalidation on reorder */
	columnOrderKey: string;
	/** Column visibility key for memo invalidation on visibility change */
	columnVisibilityKey: string;
	/** Enable alternating row background colors (zebra striping) */
	enableAlternatingRowColors?: boolean;
};

export type AutoPageSizeConfig = {
	rowHeight?: number;
	headerHeight?: number;
	paginationHeight?: number;
	minPageSize?: number;
	maxPageSize?: number;
};

export type PaginationProps = {
	total: number;
	defaultPage?: number;
	defaultLimit?: number;
	/**
	 * @default true
	 */
	showPageSize?: boolean;
	onPageChange?: (page: number) => void;
	onLimitChange?: (limit: number) => void;
	showTotalCount?: boolean;
	totalCountLabel?: string;
	/**
	 * Auto-calculated page size for the current container.
	 * When set, shows as "Auto (N)" option in the page size dropdown.
	 * Consumer is responsible for calculating this via useCalculatedPageSize.
	 */
	calculatedPageSize?: number | null;
};

export type TanstackTableQueryParamsConfig = {
	page?: string;
	limit?: string;
	orderBy?: string;
	expanded?: string;
};

export type TanStackTableProps<TData, TItemKey = string> = {
	data: TData[];
	columns: TableColumnDef<TData>[];
	/** Storage key for column state persistence (visibility, sizing, ordering). When set, enables unified column management. */
	columnStorageKey?: string;
	/** When false, the table renders columns in their natural array order and the persisted columnOrder slot is ignored on read and skipped on write. Use when an external source (e.g. preferences.selectColumns) is the canonical order. Default true. */
	respectColumnOrder?: boolean;
	columnSizing?: ColumnSizingState;
	onColumnSizingChange?: Dispatch<SetStateAction<ColumnSizingState>>;
	onColumnOrderChange?: (cols: TableColumnDef<TData>[]) => void;
	/** Called when a column is removed via the header menu. Use this to sync with external column preferences. */
	onColumnRemove?: (columnId: string) => void;
	isLoading?: boolean;
	/** Number of skeleton rows to show when loading with no data. Default: 10 */
	skeletonRowCount?: number;
	enableQueryParams?: boolean | string | TanstackTableQueryParamsConfig;
	/** Sort applied on mount. Read once. */
	defaultOrderBy?: SortState | null;
	pagination?: PaginationProps;
	paginationClassname?: string;
	/** Controls the sort shown in the header. Without it the table keeps its own. */
	orderBy?: SortState | null;
	/** Callback when sort changes. */
	onSort?: (sort: SortState | null) => void;
	onEndReached?: (index: number) => void;
	/** Function to get the unique key for a row (before duplicate handling).
	 * When set, enables automatic duplicate key detection and group-aware key composition. */
	getRowKey?: (row: TData) => string;
	/** Function to get the business/selection key. Defaults to getRowKey result. */
	getItemKey?: (row: TData) => TItemKey;
	/** When set, enables group-aware key generation (prefixes rowKey with group values). */
	groupBy?: Array<{ key: string }>;
	/** Extract group metadata from a row. Required when groupBy is set. */
	getGroupKey?: (row: TData) => Record<string, string>;
	getRowStyle?: (row: TData) => CSSProperties;
	getRowClassName?: (row: TData) => string;
	getRowTestId?: (row: TData) => string;
	/** Attributes and handlers for the `tr`, for a click handler that needs the event. A new function re-renders every row. */
	getRowProps?: (row: TData) => TableRowProps;
	isRowActive?: (row: TData) => boolean;
	renderRowActions?: (row: TData) => ReactNode;
	onRowClick?: (row: TData, itemKey: TItemKey, context: RowClickContext) => void;
	/** Called when ctrl+click or cmd+click on a row */
	onRowClickNewTab?: (row: TData, itemKey: TItemKey) => void;
	/** Called once the pointer rests on a row, to load what a click opens. */
	onRowHover?: (row: TData) => void;
	activeRowIndex?: number;
	renderExpandedRow?: (
		row: TData,
		rowKey: string,
		groupMeta?: Record<string, string>,
	) => ReactNode;
	getRowCanExpand?: (row: TData) => boolean;
	/**
	 * Primitive cell values use `--tanstack-plain-cell-*` from the scroll container when `cellTypographySize` is set.
	 */
	plainTextCellLineClamp?: number;
	/** Optional CSS-module typography tier for the scroll root (`--tanstack-plain-cell-font-size` / line-height + header `th`). */
	cellTypographySize?: CellTypographySize;
	/** Spread onto the scroll container. */
	tableScrollerProps?: Omit<HTMLAttributes<HTMLDivElement>, 'data'>;
	className?: string;
	testId?: string;
	/** Default: true */
	showHeader?: boolean;
	/** Keeps the header and shows this in place of the rows when `data` is empty and not loading. Without it the last rows stay. */
	emptyContent?: ReactNode;
	/** Content rendered before the pagination controls */
	prefixPaginationContent?: ReactNode;
	/** Content rendered after the pagination controls */
	suffixPaginationContent?: ReactNode;
	/** Enable alternating row background colors (zebra striping) */
	enableAlternatingRowColors?: boolean;
	/** Disable virtual scrolling and render all rows at once. Cannot be used with onEndReached. */
	disableVirtualScroll?: boolean;
	/** When this value changes, the table's scroll resets to the start. Useful for resetting scroll when the data context changes (e.g., switching categories). */
	resetScrollKey?: string;
};

export type VirtualTableHandle = {
	/** Aligns to the area below the sticky header. `align` defaults to `start`. */
	scrollToIndex: (location: {
		index: number;
		align?: 'start' | 'center' | 'end';
		behavior?: 'auto' | 'smooth';
	}) => void;
	scrollTo: (options: ScrollToOptions) => void;
	scrollBy: (options: ScrollToOptions) => void;
};

export type TanStackTableHandle = VirtualTableHandle & {
	goToPage: (page: number) => void;
};
