import {
	type HTMLAttributes,
	isValidElement,
	type ReactNode,
	useMemo,
	useRef,
	useState,
} from 'react';
import { ArrowDown, ArrowUp, ChevronsUpDown } from '@signozhq/icons';
import { Pagination } from '@signozhq/ui/pagination';
import cx from 'classnames';
import { coerceToString } from 'utils/stringUtils';

import ResizableHeader from './ResizableHeader';
import type { RecordColumn } from './types';

import styles from './RecordTable.module.scss';

enum SortOrder {
	Ascending = 'ascending',
	Descending = 'descending',
}

interface SortState {
	columnKey: string;
	order: SortOrder;
}

const PAGE_SIZES = [10, 20, 50, 100];
// Below this the page-size picker has nothing useful to offer.
const PAGE_SIZE_PICKER_MIN_ROWS = 50;

export interface RecordTablePagination {
	page: number;
	pageSize: number;
	onPageChange: (page: number) => void;
	onPageSizeChange: (pageSize: number) => void;
}

interface RecordTableProps<T> {
	columns: RecordColumn<T>[];
	rows: T[];
	onRow?: (row: T) => HTMLAttributes<HTMLElement>;
	/** Pages the rows client-side; hidden while they fit one page. */
	pagination?: RecordTablePagination;
	className?: string;
}

// Unsorted, ascending, descending, then back to unsorted.
function nextSort(
	current: SortState | null,
	columnKey: string,
): SortState | null {
	if (current?.columnKey !== columnKey) {
		return { columnKey, order: SortOrder.Ascending };
	}
	return current.order === SortOrder.Ascending
		? { columnKey, order: SortOrder.Descending }
		: null;
}

function SortIcon({ order }: { order: SortOrder | undefined }): JSX.Element {
	if (order === SortOrder.Ascending) {
		return <ArrowUp size={12} />;
	}
	if (order === SortOrder.Descending) {
		return <ArrowDown size={12} />;
	}
	return <ChevronsUpDown size={12} />;
}

/** The text of a clipped cell, for its native tooltip. */
function getCellTitle(content: ReactNode): string | undefined {
	if (typeof content === 'string') {
		return content;
	}
	if (
		isValidElement<{ children?: ReactNode }>(content) &&
		typeof content.props.children === 'string'
	) {
		return content.props.children;
	}
	return undefined;
}

/**
 * Record table of the Table and List panels: resizable and sortable columns, a pinned
 * header, and optional client-side paging. It renders its own markup because both kinds
 * paint and handle clicks on the whole `<td>`.
 */
function RecordTable<
	T extends Record<string, unknown> & { key: string | number },
>({
	columns,
	rows,
	onRow,
	pagination,
	className,
}: RecordTableProps<T>): JSX.Element {
	const [sort, setSort] = useState<SortState | null>(null);
	const scrollAreaRef = useRef<HTMLDivElement>(null);

	const sortedRows = useMemo(() => {
		const sorter = columns.find((col) => col.key === sort?.columnKey)?.sorter;
		if (!sort || !sorter) {
			return rows;
		}
		const direction = sort.order === SortOrder.Ascending ? 1 : -1;
		return [...rows].sort((a, b) => sorter(a, b) * direction);
	}, [columns, rows, sort]);

	const pageSize = pagination?.pageSize ?? sortedRows.length;
	const pageCount = Math.max(1, Math.ceil(sortedRows.length / (pageSize || 1)));
	const page = Math.min(pagination?.page ?? 1, pageCount);
	const pageRows = pagination
		? sortedRows.slice((page - 1) * pageSize, page * pageSize)
		: sortedRows;

	const scrollToTop = (): void => {
		if (scrollAreaRef.current) {
			scrollAreaRef.current.scrollTop = 0;
		}
	};

	const handleSort = (columnKey: string): void => {
		setSort(nextSort(sort, columnKey));
		pagination?.onPageChange(1);
		scrollToTop();
	};

	const handlePageChange = (nextPage: number): void => {
		pagination?.onPageChange(nextPage);
		scrollToTop();
	};

	const handlePageSizeChange = (nextPageSize: number): void => {
		pagination?.onPageSizeChange(nextPageSize);
		scrollToTop();
	};

	return (
		<>
			<div
				ref={scrollAreaRef}
				className={cx(styles.scrollArea, className)}
				data-testid="record-table-scroll-area"
			>
				<table className={styles.table}>
					<colgroup>
						{columns.map((col) => (
							<col
								key={col.key}
								style={col.width ? { width: col.width } : undefined}
							/>
						))}
					</colgroup>
					<thead>
						<tr>
							{columns.map((col) => {
								const order = sort?.columnKey === col.key ? sort.order : undefined;
								return (
									<ResizableHeader
										key={col.key}
										scope="col"
										aria-sort={col.sorter ? (order ?? 'none') : undefined}
										{...col.onHeaderCell?.()}
									>
										{col.sorter ? (
											<button
												type="button"
												className={styles.sortButton}
												onClick={(): void => handleSort(col.key)}
											>
												<span className={styles.headerLabel}>{col.title}</span>
												<SortIcon order={order} />
											</button>
										) : (
											<div
												className={cx(styles.headerLabel, {
													[styles.clipped]: col.ellipsis,
												})}
												title={col.ellipsis ? col.title : undefined}
											>
												{col.title}
											</div>
										)}
									</ResizableHeader>
								);
							})}
						</tr>
					</thead>
					<tbody>
						{pageRows.length === 0 && (
							<tr>
								<td colSpan={columns.length} className={styles.empty}>
									No data
								</td>
							</tr>
						)}
						{pageRows.map((row, index) => (
							<tr
								key={row.key}
								data-index={index}
								data-row-key={row.key}
								{...onRow?.(row)}
							>
								{columns.map((col) => {
									const value = row[col.dataIndex];
									const content = col.render
										? col.render(value, row, index)
										: coerceToString(value);
									const cell = col.onCell?.(row);
									return (
										<td
											key={col.key}
											title={col.ellipsis ? getCellTitle(content) : undefined}
											{...cell}
											className={cx(cell?.className, {
												[styles.clipped]: col.ellipsis,
											})}
										>
											{content}
										</td>
									);
								})}
							</tr>
						))}
					</tbody>
				</table>
			</div>
			{pagination && sortedRows.length > pageSize && (
				<div className={styles.pagination}>
					<Pagination
						current={page}
						total={sortedRows.length}
						pageSize={pageSize}
						onPageChange={handlePageChange}
						onPageSizeChange={handlePageSizeChange}
						showTotal={false}
						align="end"
						pageSizeOptions={
							sortedRows.length > PAGE_SIZE_PICKER_MIN_ROWS && {
								label: 'Page Size',
								items: [...new Set([...PAGE_SIZES, pageSize])]
									.sort((a, b) => a - b)
									.map((size) => ({ value: size, label: `${size} / page` })),
							}
						}
					/>
				</div>
			)}
		</>
	);
}

export default RecordTable;
