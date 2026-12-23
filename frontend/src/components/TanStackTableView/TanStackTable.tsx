import type { ComponentProps, CSSProperties } from 'react';
import {
	forwardRef,
	memo,
	useCallback,
	useEffect,
	useImperativeHandle,
	useLayoutEffect,
	useMemo,
	useRef,
} from 'react';
import type { TableComponents } from 'react-virtuoso';
import { TableVirtuoso, TableVirtuosoHandle } from 'react-virtuoso';
import { DndContext, pointerWithin } from '@dnd-kit/core';
import {
	horizontalListSortingStrategy,
	SortableContext,
} from '@dnd-kit/sortable';
import { Combobox } from '@signozhq/ui/combobox';
import { Pagination } from '@signozhq/ui/pagination';
import { Spinner } from '@signozhq/ui/spinner';
import type { Row } from '@tanstack/react-table';
import {
	ColumnDef,
	ColumnPinningState,
	getCoreRowModel,
	useReactTable,
} from '@tanstack/react-table';
import cx from 'classnames';
import { useIsDarkMode } from 'hooks/useDarkMode';

import TanStackCustomTableRow from './TanStackCustomTableRow';
import TanStackEmptyRow from './TanStackEmptyRow';
import TanStackHeaderRow from './TanStackHeaderRow';
import {
	ColumnVisibilitySync,
	TableLoadingSync,
	TanStackTableStateProvider,
} from './TanStackTableStateContext';
import {
	FlatItem,
	SortState,
	TableRowContext,
	TanStackTableHandle,
	TanStackTableProps,
} from './types';
import { chromePerformanceMeasureTanstackTable } from './perfDevtools';
import { useColumnDnd } from './useColumnDnd';
import { useColumnHandlers } from './useColumnHandlers';
import { useColumnState } from './useColumnState';
import { useEffectiveData } from './useEffectiveData';
import { useFlatItems } from './useFlatItems';
import { useResetScroll } from './useResetScroll';
import { useRowKeyData } from './useRowKeyData';
import { useTableParams } from './useTableParams';
import {
	buildPageSizeItems,
	buildTanstackColumnDef,
	getFillColumnIndex,
} from './utils';
import { VirtuosoTableColGroup } from './VirtuosoTableColGroup';

import tableStyles from './TanStackTable.module.scss';
import viewStyles from './TanStackTableView.module.scss';
import { chromePerformanceNow } from 'lib/chromePerformanceDevTools';

const COLUMN_DND_AUTO_SCROLL = {
	layoutShiftCompensation: false as const,
	threshold: { x: 0.2, y: 0 },
};

const INCREASE_VIEWPORT_BY = { top: 500, bottom: 500 };

const noopColumnVisibility = (): void => {};

// eslint-disable-next-line sonarjs/cognitive-complexity
function TanStackTableInner<TData, TItemKey = string>(
	{
		data,
		columns,
		columnStorageKey,
		respectColumnOrder = true,
		columnSizing: columnSizingProp,
		onColumnSizingChange,
		onColumnOrderChange,
		onColumnRemove,
		isLoading = false,
		skeletonRowCount = 10,
		enableQueryParams,
		pagination,
		paginationClassname,
		onEndReached,
		getRowKey,
		getItemKey,
		groupBy,
		getGroupKey,
		getRowStyle,
		getRowClassName,
		getRowTestId,
		getRowProps,
		isRowActive,
		renderRowActions,
		onRowClick,
		onRowClickNewTab,
		orderBy: orderByProp,
		onSort,
		activeRowIndex,
		renderExpandedRow,
		getRowCanExpand,
		tableScrollerProps,
		plainTextCellLineClamp,
		cellTypographySize,
		className,
		testId,
		showHeader = true,
		emptyContent,
		prefixPaginationContent,
		suffixPaginationContent,
		enableAlternatingRowColors,
		disableVirtualScroll,
		resetScrollKey,
	}: TanStackTableProps<TData, TItemKey>,
	forwardedRef: React.ForwardedRef<TanStackTableHandle>,
): JSX.Element {
	if (disableVirtualScroll && onEndReached) {
		throw new Error(
			'TanStackTable: Cannot use onEndReached with disableVirtualScroll. Infinite scroll requires virtualization.',
		);
	}

	const renderStart = chromePerformanceNow();

	const virtuosoRef = useRef<TableVirtuosoHandle | null>(null);
	const isDarkMode = useIsDarkMode();

	const {
		page,
		limit,
		setPage: internalSetPage,
		setLimit: internalSetLimit,
		orderBy: internalOrderBy,
		setOrderBy: internalSetOrderBy,
		expanded,
		setExpanded,
	} = useTableParams(enableQueryParams, {
		page: pagination?.defaultPage,
		limit: pagination?.defaultLimit ?? pagination?.calculatedPageSize ?? 10,
	});

	const orderBy = orderByProp === undefined ? internalOrderBy : orderByProp;

	const pageSizeItems = useMemo(
		() => buildPageSizeItems(pagination?.calculatedPageSize),
		[pagination?.calculatedPageSize],
	);

	const setOrderBy = useCallback(
		(sort: SortState | null) => {
			internalSetOrderBy(sort);
			onSort?.(sort);
		},
		[internalSetOrderBy, onSort],
	);

	const setPage = useCallback(
		(p: number) => {
			internalSetPage(p);
			pagination?.onPageChange?.(p);
		},
		[internalSetPage, pagination],
	);

	const setLimit = useCallback(
		(l: number) => {
			internalSetLimit(l);
			internalSetPage(1);
			pagination?.onLimitChange?.(l);
		},
		[internalSetLimit, internalSetPage, pagination],
	);

	const isGrouped = (groupBy?.length ?? 0) > 0;

	const {
		columnVisibility: storeVisibility,
		columnSizing: storeSizing,
		sortedColumns,
		hideColumn,
		setColumnSizing: storeSetSizing,
		setColumnOrder: storeSetOrder,
	} = useColumnState({
		storageKey: columnStorageKey,
		columns,
		isGrouped,
		respectColumnOrder,
	});

	// Use store values when columnStorageKey is provided, otherwise fall back to props/defaults
	const effectiveColumns = columnStorageKey ? sortedColumns : columns;
	const effectiveVisibility = columnStorageKey ? storeVisibility : {};
	const effectiveSizing = columnStorageKey
		? storeSizing
		: (columnSizingProp ?? {});

	const effectiveData = useEffectiveData<TData>({
		data,
		isLoading,
		limit,
		skeletonRowCount,
	});

	const { rowKeyData, getRowKeyData } = useRowKeyData<TData, TItemKey>({
		data: effectiveData,
		isLoading,
		getRowKey,
		getItemKey,
		groupBy,
		getGroupKey,
	});

	const {
		handleColumnSizingChange,
		handleColumnOrderChange,
		handleRemoveColumn,
	} = useColumnHandlers({
		columnStorageKey,
		respectColumnOrder,
		effectiveSizing,
		storeSetSizing,
		storeSetOrder,
		hideColumn,
		onColumnSizingChange,
		onColumnOrderChange,
		onColumnRemove,
	});

	const columnPinning = useMemo<ColumnPinningState>(
		() => ({
			left: effectiveColumns.filter((c) => c.pin === 'left').map((c) => c.id),
			right: effectiveColumns.filter((c) => c.pin === 'right').map((c) => c.id),
		}),
		[effectiveColumns],
	);

	// A rebuilt column def is a new cell component to React, which remounts every
	// cell it renders. Read the row callbacks through refs so inline ones do not.
	const isRowActiveRef = useRef(isRowActive);
	isRowActiveRef.current = isRowActive;
	const getRowKeyDataRef = useRef(getRowKeyData);
	getRowKeyDataRef.current = getRowKeyData;

	const tanstackColumns = useMemo<ColumnDef<TData>[]>(
		() =>
			effectiveColumns.map((colDef) =>
				buildTanstackColumnDef<TData, TItemKey>(
					colDef,
					(row) => isRowActiveRef.current?.(row) ?? false,
					(index) => getRowKeyDataRef.current(index),
				),
			),
		[effectiveColumns],
	);

	const getRowId = useCallback(
		(row: TData, index: number): string => {
			if (rowKeyData) {
				return rowKeyData[index]?.finalKey ?? String(index);
			}
			const r = row as Record<string, unknown>;
			if (r != null && typeof r.id !== 'undefined') {
				return String(r.id);
			}
			return String(index);
		},
		[rowKeyData],
	);

	const tableGetRowCanExpand = useCallback(
		(row: Row<TData>): boolean =>
			getRowCanExpand ? getRowCanExpand(row.original) : true,
		[getRowCanExpand],
	);

	const isExpandEnabled = Boolean(renderExpandedRow);
	useEffect(() => {
		const hasExpanded =
			typeof expanded === 'boolean' ? expanded : Object.keys(expanded).length > 0;
		if (!isExpandEnabled && hasExpanded) {
			setExpanded({});
		}
	}, [isExpandEnabled, expanded, setExpanded]);

	const table = useReactTable({
		data: effectiveData,
		columns: tanstackColumns,
		enableColumnResizing: true,
		enableColumnPinning: true,
		columnResizeMode: 'onChange',
		getCoreRowModel: getCoreRowModel(),
		getRowId,
		enableExpanding: isExpandEnabled,
		getRowCanExpand: renderExpandedRow ? tableGetRowCanExpand : undefined,
		onColumnSizingChange: handleColumnSizingChange,
		onColumnVisibilityChange: noopColumnVisibility,
		onExpandedChange: setExpanded,
		state: {
			columnSizing: effectiveSizing,
			columnVisibility: effectiveVisibility,
			columnPinning,
			expanded,
		},
	});

	// Keep refs to avoid recreating virtuosoComponents on every resize/render
	const tableRef = useRef(table);
	tableRef.current = table;
	const columnsRef = useRef(effectiveColumns);
	columnsRef.current = effectiveColumns;

	const tableRows = table.getRowModel().rows;

	const { flatItems: allFlatItems, flatIndexForActiveRow } = useFlatItems({
		tableRows,
		renderExpandedRow,
		expanded,
		activeRowIndex,
	});

	const isEmpty = emptyContent !== undefined && !isLoading && data.length === 0;
	const flatItems = useMemo(
		() => (isEmpty ? [] : allFlatItems),
		[isEmpty, allFlatItems],
	);

	// keep previous count just to avoid flashing the pagination component
	const prevTotalCountRef = useRef(pagination?.total || 0);
	if (pagination?.total && pagination?.total > 0) {
		prevTotalCountRef.current = pagination?.total;
	}
	const effectiveTotalCount = !isLoading
		? pagination?.total || 0
		: prevTotalCountRef.current;

	useEffect(() => {
		if (flatIndexForActiveRow < 0) {
			return;
		}
		virtuosoRef.current?.scrollToIndex({
			index: flatIndexForActiveRow,
			align: 'center',
			behavior: 'auto',
		});
	}, [flatIndexForActiveRow]);

	useResetScroll(virtuosoRef, resetScrollKey);

	const { sensors, columnIds, handleDragEnd } = useColumnDnd({
		columns: effectiveColumns,
		onColumnOrderChange: handleColumnOrderChange,
	});

	const hasSingleColumn = useMemo(
		() => effectiveColumns.filter((c) => !c.pin).length <= 1,
		[effectiveColumns],
	);

	const canRemoveColumn = !hasSingleColumn;

	const flatHeaders = useMemo(
		() => table.getFlatHeaders().filter((header) => !header.isPlaceholder),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[tanstackColumns, columnPinning, effectiveVisibility],
	);

	const columnsById = useMemo(
		() => new Map(effectiveColumns.map((c) => [c.id, c] as const)),
		[effectiveColumns],
	);

	const visibleColumnsCount = table.getVisibleFlatColumns().length;

	useLayoutEffect(() => {
		chromePerformanceMeasureTanstackTable('Table render', renderStart, {
			track: 'Table render',
			color: 'primary',
			tooltipText: 'TanStackTable render + commit',
			properties: [
				['rows', String(flatItems.length)],
				['columns', String(visibleColumnsCount)],
				['loading', String(isLoading)],
			],
		});
	});

	const columnOrderKey = useMemo(() => columnIds.join(','), [columnIds]);
	const columnVisibilityKey = useMemo(
		() =>
			table
				.getVisibleFlatColumns()
				.map((c) => c.id)
				.join(','),
		// we want to explicitly have table out of this deps
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[effectiveVisibility, columnIds],
	);

	const virtuosoContext = useMemo<TableRowContext<TData, TItemKey>>(
		() => ({
			getRowStyle,
			getRowClassName,
			getRowTestId,
			getRowProps,
			isRowActive,
			renderRowActions,
			onRowClick,
			onRowClickNewTab,
			renderExpandedRow,
			emptyContent,
			getRowKeyData,
			colCount: visibleColumnsCount,
			isDarkMode,
			plainTextCellLineClamp,
			hasSingleColumn,
			columnOrderKey,
			columnVisibilityKey,
			columnDefs: tanstackColumns,
			enableAlternatingRowColors,
		}),
		[
			getRowStyle,
			getRowClassName,
			getRowTestId,
			getRowProps,
			isRowActive,
			renderRowActions,
			onRowClick,
			onRowClickNewTab,
			renderExpandedRow,
			emptyContent,
			getRowKeyData,
			visibleColumnsCount,
			isDarkMode,
			plainTextCellLineClamp,
			hasSingleColumn,
			columnOrderKey,
			columnVisibilityKey,
			tanstackColumns,
			enableAlternatingRowColors,
		],
	);

	const tableHeader = useCallback(() => {
		const fillColumnIndex = getFillColumnIndex(
			flatHeaders.map((header) => columnsById.get(header.id)),
		);
		return (
			<DndContext
				sensors={sensors}
				collisionDetection={pointerWithin}
				onDragEnd={handleDragEnd}
				autoScroll={COLUMN_DND_AUTO_SCROLL}
			>
				<SortableContext items={columnIds} strategy={horizontalListSortingStrategy}>
					<tr>
						{flatHeaders.map((header, index) => {
							const column = columnsById.get(header.id);
							if (!column) {
								return null;
							}
							const isResizableFill =
								column.enableResize === true &&
								column.width?.ignoreLastColumnFill === true;
							return (
								<TanStackHeaderRow
									key={header.id}
									column={column}
									header={header}
									isDarkMode={isDarkMode}
									hasSingleColumn={hasSingleColumn}
									onRemoveColumn={handleRemoveColumn}
									canRemoveColumn={canRemoveColumn}
									orderBy={orderBy}
									onSort={setOrderBy}
									isLastColumn={index >= fillColumnIndex && !isResizableFill}
								/>
							);
						})}
					</tr>
				</SortableContext>
			</DndContext>
		);
	}, [
		sensors,
		handleDragEnd,
		columnIds,
		flatHeaders,
		columnsById,
		isDarkMode,
		hasSingleColumn,
		handleRemoveColumn,
		canRemoveColumn,
		orderBy,
		setOrderBy,
	]);

	const handleEndReached = useCallback(
		(index: number): void => {
			onEndReached?.(index);
		},
		[onEndReached],
	);

	const isInfiniteScrollMode = Boolean(onEndReached);
	const showInfiniteScrollLoader = isInfiniteScrollMode && isLoading;

	useImperativeHandle(
		forwardedRef,
		(): TanStackTableHandle =>
			new Proxy(
				{
					goToPage: (p: number): void => {
						setPage(p);
						virtuosoRef.current?.scrollToIndex({
							index: 0,
							align: 'start',
						});
					},
				} as TanStackTableHandle,
				{
					get(target, prop): unknown {
						if (prop in target) {
							return Reflect.get(target, prop);
						}
						const v = virtuosoRef.current as unknown as Record<string, unknown>;
						const value = v?.[prop as string];
						if (typeof value === 'function') {
							return (value as (...a: unknown[]) => unknown).bind(virtuosoRef.current);
						}
						return value;
					},
				},
			),
		[setPage],
	);

	const showPagination = Boolean(pagination && !onEndReached);

	const { className: tableScrollerClassName, ...restTableScrollerProps } =
		tableScrollerProps ?? {};

	const cellTypographyClass = useMemo((): string | undefined => {
		if (cellTypographySize === 'small') {
			return viewStyles.cellTypographySmall;
		}
		if (cellTypographySize === 'medium') {
			return viewStyles.cellTypographyMedium;
		}
		if (cellTypographySize === 'large') {
			return viewStyles.cellTypographyLarge;
		}
		return undefined;
	}, [cellTypographySize]);

	const virtuosoClassName = useMemo(
		() =>
			cx(
				viewStyles.tanstackTableVirtuosoScroll,
				cellTypographyClass,
				tableScrollerClassName,
			),
		[cellTypographyClass, tableScrollerClassName],
	);

	const virtuosoTableStyle = useMemo(
		() =>
			({
				'--tanstack-plain-body-line-clamp': plainTextCellLineClamp,
			}) as CSSProperties,
		[plainTextCellLineClamp],
	);

	type VirtuosoTableComponentProps = ComponentProps<
		NonNullable<
			TableComponents<FlatItem<TData>, TableRowContext<TData, TItemKey>>['Table']
		>
	>;

	// Use refs in virtuosoComponents to keep the component reference stable during resize
	// This prevents Virtuoso from re-rendering all rows when columns are resized
	const virtuosoComponents = useMemo(
		(): TableComponents<FlatItem<TData>, TableRowContext<TData, TItemKey>> => ({
			Table: ({ style, children }: VirtuosoTableComponentProps): JSX.Element => (
				<table className={tableStyles.tanStackTable} style={style}>
					<VirtuosoTableColGroup
						columns={columnsRef.current}
						table={tableRef.current}
					/>
					{children}
				</table>
			),
			TableRow: TanStackCustomTableRow,
			EmptyPlaceholder: TanStackEmptyRow,
		}),
		[],
	);

	return (
		<div
			className={cx(viewStyles.tanstackTableViewWrapper, className)}
			data-has-group-by={(groupBy?.length || 0) > 0}
		>
			<TanStackTableStateProvider>
				<TableLoadingSync
					isLoading={isLoading}
					isInfiniteScrollMode={isInfiniteScrollMode}
				/>
				<ColumnVisibilitySync visibility={effectiveVisibility} />
				{disableVirtualScroll ? (
					<div
						className={virtuosoClassName}
						{...restTableScrollerProps}
						data-testid={testId}
					>
						<table className={tableStyles.tanStackTable} style={virtuosoTableStyle}>
							<VirtuosoTableColGroup columns={effectiveColumns} table={table} />
							{showHeader && <thead>{tableHeader()}</thead>}
							{isEmpty && <TanStackEmptyRow context={virtuosoContext} />}
							<tbody>
								{(isLoading && data.length === 0
									? flatItems.slice(0, skeletonRowCount)
									: flatItems
								).map((item, index) => (
									<TanStackCustomTableRow
										key={
											item.kind === 'expansion' ? `${item.row.id}-expansion` : item.row.id
										}
										item={item}
										context={virtuosoContext}
										data-index={index}
										data-item-index={index}
										data-known-size={0}
									/>
								))}
							</tbody>
						</table>
					</div>
				) : (
					<TableVirtuoso<FlatItem<TData>, TableRowContext<TData, TItemKey>>
						className={virtuosoClassName}
						ref={virtuosoRef}
						{...restTableScrollerProps}
						data={flatItems}
						totalCount={flatItems.length}
						context={virtuosoContext}
						increaseViewportBy={INCREASE_VIEWPORT_BY}
						initialTopMostItemIndex={
							flatIndexForActiveRow >= 0 ? flatIndexForActiveRow : 0
						}
						fixedHeaderContent={showHeader ? tableHeader : undefined}
						style={virtuosoTableStyle}
						components={virtuosoComponents}
						endReached={onEndReached ? handleEndReached : undefined}
						data-testid={testId}
					/>
				)}
				{showInfiniteScrollLoader && (
					<div
						className={viewStyles.tanstackLoadingOverlay}
						data-testid="tanstack-infinite-loader"
					>
						<Spinner size={20} role="status" aria-label="Loading more" />
					</div>
				)}
				{showPagination && pagination && (
					<div className={cx(viewStyles.paginationContainer, paginationClassname)}>
						{prefixPaginationContent}
						{pagination.showTotalCount && effectiveTotalCount > 0 && (
							<span
								className={viewStyles.paginationTotalCount}
								data-testid="pagination-total-count"
							>
								Showing {(page - 1) * limit + 1} -{' '}
								{Math.min(page * limit, effectiveTotalCount)} of {effectiveTotalCount}
								{pagination.totalCountLabel ? ` ${pagination.totalCountLabel}` : ''}
							</span>
						)}
						{effectiveTotalCount > limit && (
							<Pagination
								testId={testId ? `${testId}-pagination` : 'pagination'}
								current={page}
								pageSize={limit}
								total={effectiveTotalCount}
								showTotal={false}
								onPageChange={(p): void => {
									setPage(p);
									pagination.onPageChange?.(p);
								}}
							/>
						)}
						{pagination.showPageSize !== false && (
							<div className={viewStyles.paginationPageSize}>
								<Combobox
									testId="pagination-page-size"
									aria-label="Rows per page"
									placeholder="Page size"
									searchInputProps={{ placeholder: 'Search page sizes' }}
									value={limit?.toString()}
									onChange={(value: string | undefined): void => {
										const nextValue = value ?? '10';
										setLimit(+nextValue);
										pagination.onLimitChange?.(+nextValue);
										if (page !== 1) {
											setPage(1);
											pagination.onPageChange?.(1);
										}
									}}
									items={pageSizeItems}
								/>
							</div>
						)}
						{suffixPaginationContent}
					</div>
				)}
			</TanStackTableStateProvider>
		</div>
	);
}

const TanStackTableForward = forwardRef(TanStackTableInner) as <
	TData,
	TItemKey = string,
>(
	props: TanStackTableProps<TData, TItemKey> & {
		ref?: React.Ref<TanStackTableHandle>;
	},
) => JSX.Element;

export const TanStackTableBase = memo(
	TanStackTableForward,
) as typeof TanStackTableForward;
