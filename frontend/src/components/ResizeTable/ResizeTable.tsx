import {
	type CSSProperties,
	type Key,
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from 'react';
import { Pagination } from '@signozhq/ui/pagination';
import type { ColumnSizingState } from '@tanstack/react-table';
import cx from 'classnames';
import { debounce, isEqual } from 'lodash-es';
import TanStackTable, {
	type SortState,
	type TableColumnDef,
	type TableRowProps,
} from 'components/TanStackTableView';
import Empty from 'periscope/components/Empty/Empty';

import ColumnFilter from './ColumnFilter';
import { createContentStore, LiveContent } from './LiveContent';
import type { ResizeTableProps, ResizeTableSorterResult } from './types';
import {
	filterRows,
	type FilterValues,
	getColumnKey,
	getColumnShapes,
	getControlledSort,
	getInitialSort,
	getPageRows,
	getRowKey,
	type SortValue,
	sortRows,
	toCellContent,
} from './utils';

import styles from './ResizeTable.module.scss';

const DEFAULT_PAGE_SIZE = 10;
const MIN_RESIZE_WIDTH = 150;
const SIZE_CHANGER_THRESHOLD = 50;
const PAGE_SIZES = [10, 20, 50, 100];
const NO_ITEMS: never[] = [];

function useStableValue<V>(value: V): V {
	const ref = useRef(value);
	if (!isEqual(ref.current, value)) {
		ref.current = value;
	}
	return ref.current;
}

// eslint-disable-next-line sonarjs/cognitive-complexity
function ResizeTable<T extends object>({
	columns = NO_ITEMS,
	dataSource = NO_ITEMS,
	rowKey,
	loading = false,
	title,
	showHeader = true,
	size = 'large',
	scroll,
	sticky = false,
	virtual = false,
	locale,
	pagination = false,
	onChange,
	onRow,
	className,
	rootClassName,
	style,
	'data-testid': testId,
	columnWidths,
	onColumnWidthsChange,
}: ResizeTableProps<T>): JSX.Element {
	const isLoading =
		typeof loading === 'boolean' ? loading : (loading.spinning ?? true);

	const storedWidths = useStableValue(columnWidths);
	const shapes = useStableValue(getColumnShapes(columns, storedWidths));
	const columnsById = useMemo(
		() => new Map(columns.map((column, index) => [shapes[index].id, column])),
		[columns, shapes],
	);

	const [internalSort, setInternalSort] = useState<SortValue | null>(() =>
		getInitialSort(columns, shapes),
	);
	const controlledSort = getControlledSort(columns, shapes);
	const sort = useStableValue(
		controlledSort === undefined ? internalSort : controlledSort,
	);
	const [filters, setFilters] = useState<FilterValues>({});
	const [internalPage, setInternalPage] = useState(1);
	const [internalPageSize, setInternalPageSize] = useState(
		(pagination && pagination.defaultPageSize) || DEFAULT_PAGE_SIZE,
	);

	const rows = useMemo(
		() =>
			sortRows(filterRows(dataSource, columnsById, filters), columnsById, sort),
		[dataSource, columnsById, filters, sort],
	);

	const paginationConfig = pagination || undefined;
	const pageSize = paginationConfig?.pageSize ?? internalPageSize;
	const total = paginationConfig?.total ?? rows.length;
	const pageCount = Math.max(1, Math.ceil(total / pageSize));
	const page = Math.min(paginationConfig?.current ?? internalPage, pageCount);
	const isPaginated = Boolean(paginationConfig);
	const pageRows = useMemo(
		() =>
			isPaginated ? getPageRows(rows, { page, pageSize, total }) : [...rows],
		[isPaginated, rows, page, pageSize, total],
	);
	const rowIndexes = useMemo(
		() => new Map(pageRows.map((row, index) => [row, index])),
		[pageRows],
	);

	const getSorterResult = (
		id: string,
		order: SortValue['order'] | undefined,
	): ResizeTableSorterResult<T> => {
		const column = columnsById.get(id);
		return column
			? {
					columnKey: getColumnKey(column, id),
					field: column.dataIndex,
					order,
					column: order ? column : undefined,
				}
			: {};
	};

	const notifyChange = (next: {
		page?: number;
		pageSize?: number;
		filters?: FilterValues;
		sort?: ResizeTableSorterResult<T>;
	}): void => {
		const nextFilters = next.filters ?? filters;
		const reportedFilters: Record<string, Key[] | null> = {};
		shapes.forEach(({ id, hasFilter }, index) => {
			if (hasFilter) {
				reportedFilters[String(getColumnKey(columns[index], id))] =
					nextFilters[id] ?? null;
			}
		});
		onChange?.(
			paginationConfig
				? {
						current: next.page ?? page,
						pageSize: next.pageSize ?? pageSize,
						total,
					}
				: {},
			reportedFilters,
			next.sort ?? (sort ? getSorterResult(sort.id, sort.order) : {}),
		);
	};

	const handleSort = (next: SortState | null): void => {
		const nextSort: SortValue | null = next && {
			id: next.columnName,
			order: next.order === 'asc' ? 'ascend' : 'descend',
		};
		const changedId = nextSort?.id ?? sort?.id;
		setInternalSort(nextSort);
		if (changedId) {
			notifyChange({ sort: getSorterResult(changedId, nextSort?.order) });
		}
	};

	const handlePageChange = (nextPage: number, nextPageSize = pageSize): void => {
		setInternalPage(nextPage);
		setInternalPageSize(nextPageSize);
		paginationConfig?.onChange?.(nextPage, nextPageSize);
		notifyChange({ page: nextPage, pageSize: nextPageSize });
	};

	// Pagination follows a new page size with `onPageChange(1)`, in the same event.
	const isPageSizeChangeRef = useRef(false);
	const handlePageSizeChange = (nextPageSize: number): void => {
		isPageSizeChangeRef.current = true;
		handlePageChange(1, nextPageSize);
	};
	const handlePageClick = (nextPage: number): void => {
		if (isPageSizeChangeRef.current) {
			isPageSizeChangeRef.current = false;
			return;
		}
		handlePageChange(nextPage);
	};

	const handleFilter = (id: string, keys: Key[]): void => {
		const { [id]: _previous, ...otherFilters } = filters;
		const nextFilters =
			keys.length > 0 ? { ...otherFilters, [id]: keys } : otherFilters;
		setFilters(nextFilters);
		setInternalPage(1);
		notifyChange({ page: 1, filters: nextFilters });
	};

	const renderersRef = useRef({
		cell: (_id: string, _row: T): React.ReactNode => null,
		header: (_id: string): React.ReactNode => null,
		filter: (_id: string): React.ReactNode => null,
	});
	renderersRef.current = {
		cell: (id, row): React.ReactNode => {
			// The table can ask for a placeholder row before it shows the skeletons.
			const index = rowIndexes.get(row);
			if (index === undefined) {
				return null;
			}
			const column = columnsById.get(id);
			const value: unknown = column?.dataIndex
				? Reflect.get(row, column.dataIndex)
				: undefined;
			const content = column?.render
				? column.render(value, row, index)
				: toCellContent(value);
			return column?.ellipsis ? (
				<div className={styles.ellipsis}>{content}</div>
			) : (
				content
			);
		},
		header: (id): React.ReactNode => columnsById.get(id)?.title,
		filter: (id): React.ReactNode => {
			const column = columnsById.get(id);
			if (!column?.filterDropdown) {
				return null;
			}
			return (
				<ColumnFilter
					label={typeof column.title === 'string' ? column.title : id}
					testId={`column-filter-${id}`}
					appliedKeys={filters[id]}
					onApply={(keys): void => handleFilter(id, keys)}
					onOpenChange={(open): void => column.onFilterDropdownOpenChange?.(open)}
					renderDropdown={(props): React.ReactNode => column.filterDropdown?.(props)}
				/>
			);
		},
	};
	const contentVersion = useMemo(
		() => ({ columns, rowIndexes, filters }),
		[columns, rowIndexes, filters],
	);

	const [contentStore] = useState(() => createContentStore(contentVersion));
	useLayoutEffect(() => {
		contentStore.setState({ version: contentVersion });
	}, [contentStore, contentVersion]);

	const tableColumns = useMemo(
		() =>
			shapes.map(
				({ id, textTitle, width, isSortable, hasFilter }): TableColumnDef<T> => ({
					id,
					header:
						textTitle ??
						((): JSX.Element => (
							<LiveContent
								store={contentStore}
								render={() => renderersRef.current.header(id)}
							/>
						)),
					cell: ({ row }): JSX.Element => (
						<LiveContent
							store={contentStore}
							render={() => renderersRef.current.cell(id, row)}
						/>
					),
					headerFilter: hasFilter
						? (): JSX.Element => (
								<LiveContent
									store={contentStore}
									render={() => renderersRef.current.filter(id)}
								/>
							)
						: undefined,
					enableSort: isSortable,
					enableMove: false,
					enableResize: typeof width === 'number',
					width: {
						default: width ?? 'auto',
						min: typeof width === 'number' ? Math.min(width, MIN_RESIZE_WIDTH) : 0,
						ignoreLastColumnFill: true,
					},
				}),
			),
		[shapes, contentStore],
	);

	const [userSizing, setUserSizing] = useState<ColumnSizingState>({});
	useEffect(() => {
		setUserSizing((current) => (Object.keys(current).length > 0 ? {} : current));
	}, [storedWidths]);

	const onColumnWidthsChangeRef = useRef(onColumnWidthsChange);
	useEffect(() => {
		onColumnWidthsChangeRef.current = onColumnWidthsChange;
	}, [onColumnWidthsChange]);
	const reportWidths = useRef(
		debounce((widths: Record<string, number>) => {
			onColumnWidthsChangeRef.current?.(widths);
		}, 1000),
	).current;
	const lastReportedWidthsRef = useRef<Record<string, number>>({});

	useEffect(() => {
		const widths: Record<string, number> = {};
		shapes.forEach(({ id, dataIndex, width }) => {
			const current = userSizing[id] ?? width;
			if (dataIndex && typeof current === 'number') {
				widths[dataIndex] = current;
			}
		});
		if (
			!onColumnWidthsChangeRef.current ||
			Object.keys(widths).length === 0 ||
			isEqual(widths, lastReportedWidthsRef.current)
		) {
			return;
		}
		lastReportedWidthsRef.current = widths;
		reportWidths(widths);
	}, [shapes, userSizing, reportWidths]);

	// While the first page loads the rows are placeholders, not records.
	const hasRecords = !isLoading || dataSource.length > 0;
	const getKey = useCallback((row: T) => getRowKey(row, rowKey), [rowKey]);
	const getRowProps = useCallback(
		(row: T): TableRowProps => {
			const props = onRow?.(row, rowIndexes.get(row) ?? 0) ?? {};
			return {
				'data-row-key': getKey(row),
				...props,
				className: cx(props.className, props.onClick && styles.clickableRow),
			};
		},
		[getKey, onRow, rowIndexes],
	);

	const emptyContent =
		locale && 'emptyText' in locale ? (
			(locale.emptyText ?? null)
		) : (
			<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No data" />
		);

	const maxHeight = scroll?.y;
	const rootStyle: CSSProperties & { '--resize-table-max-height'?: string } =
		maxHeight === undefined
			? { ...style }
			: { ...style, '--resize-table-max-height': `${maxHeight}px` };

	return (
		<div
			className={cx(
				'resize-main-table',
				styles.root,
				size === 'middle' && styles.sizeMiddle,
				size === 'small' && styles.sizeSmall,
				sticky && styles.fillParent,
				className,
				rootClassName,
			)}
			style={rootStyle}
			data-testid={testId}
			aria-busy={isLoading}
		>
			{title && (
				<div className={styles.title} data-testid="resize-table-title">
					{title()}
				</div>
			)}
			<TanStackTable<T>
				className={cx(
					maxHeight !== undefined && styles.limitedHeight,
					virtual && styles.virtual,
				)}
				data={pageRows}
				columns={tableColumns}
				columnSizing={userSizing}
				onColumnSizingChange={setUserSizing}
				getRowKey={getKey}
				getRowProps={hasRecords ? getRowProps : undefined}
				isLoading={isLoading}
				orderBy={
					sort && {
						columnName: sort.id,
						order: sort.order === 'ascend' ? 'asc' : 'desc',
					}
				}
				onSort={handleSort}
				showHeader={showHeader}
				cellTypographySize="medium"
				emptyContent={emptyContent}
				disableVirtualScroll={!virtual}
			/>
			{paginationConfig && total > pageSize && (
				<div
					className={cx(
						styles.pagination,
						paginationConfig.align === 'start' && styles.paginationStart,
					)}
				>
					{paginationConfig.showTotal?.(total, [
						(page - 1) * pageSize + 1,
						Math.min(page * pageSize, total),
					])}
					<Pagination
						testId={testId ? `${testId}-pagination` : 'table-pagination'}
						current={page}
						pageSize={pageSize}
						total={total}
						showTotal={false}
						align={paginationConfig.align}
						pageSizeOptions={
							(paginationConfig.showSizeChanger ?? total > SIZE_CHANGER_THRESHOLD)
								? { items: PAGE_SIZES }
								: false
						}
						onPageChange={handlePageClick}
						onPageSizeChange={handlePageSizeChange}
					/>
				</div>
			)}
		</div>
	);
}

export default ResizeTable;
