import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader } from '@signozhq/icons';
import { Typography } from '@signozhq/ui/typography';
import { Input, Spin } from 'antd';
import logEvent from 'api/common/logEvent';
import TanStackTable from 'components/TanStackTableView';
import type {
	SortState,
	TableColumnDef,
	TanStackTableHandle,
} from 'components/TanStackTableView/types';

import ColumnSearchFilter from './ColumnSearchFilter';
import { DEFAULT_ORDER_BY, COLUMN_STORAGE_KEY, PAGE_SIZE } from './constants';
import { columns } from './table.config';
import { useQueueOverview } from './useQueueOverview';
import { filterRows, migrateColumnOrder, sortRows } from './utils';

import styles from './CeleryOverviewTable.module.scss';

export type RowData = {
	key: string | number;
	[key: string]: string | number;
};

const getRowKey = (row: RowData): string => String(row.key);

export default function CeleryOverviewTable({
	onRowClick,
}: {
	onRowClick: (record: RowData) => void;
}): JSX.Element {
	const { data, isFetching: isLoading } = useQueueOverview();
	const tableData = useMemo(() => data ?? [], [data]);

	// Before the table mounts and reads the column store.
	useState(migrateColumnOrder);

	const tableRef = useRef<TanStackTableHandle>(null);
	const [searchText, setSearchText] = useState('');
	const [columnFilters, setColumnFilters] = useState<Record<string, string>>({});
	const [orderBy, setOrderBy] = useState<SortState | null>(DEFAULT_ORDER_BY);
	const [page, setPage] = useState(1);

	const filteredData = useMemo(
		() => sortRows(filterRows(tableData, searchText, columnFilters), orderBy),
		[tableData, searchText, columnFilters, orderBy],
	);

	const pageCount = Math.max(1, Math.ceil(filteredData.length / PAGE_SIZE));
	const currentPage = Math.min(page, pageCount);
	const pageData = useMemo(
		() =>
			filteredData.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
		[filteredData, currentPage],
	);

	useEffect(() => {
		if (tableData.length > 0 && page > pageCount) {
			tableRef.current?.goToPage(pageCount);
		}
	}, [tableData, page, pageCount]);

	const tableColumns = useMemo((): TableColumnDef<RowData>[] => {
		const setColumnFilter = (id: string, value: string): void => {
			setColumnFilters((filters) => ({ ...filters, [id]: value }));
			tableRef.current?.goToPage(1);
		};

		return columns.map((column) => ({
			...column,
			headerFilter: (): JSX.Element => (
				<ColumnSearchFilter
					columnId={column.id}
					value={columnFilters[column.id] ?? ''}
					onClose={(value): void => setColumnFilter(column.id, value)}
					onSearch={(value): void => {
						setColumnFilter(column.id, value);
						setSearchText(value);
					}}
					onReset={(): void => {
						setColumnFilter(column.id, '');
						setSearchText('');
					}}
				/>
			),
		}));
	}, [columnFilters]);

	const handleSort = (sort: SortState | null): void => {
		setOrderBy(sort);
		setPage(1);
	};

	const handleRowClick = (record: RowData): void => {
		onRowClick(record);
		logEvent('MQ Overview Page: Right Panel', { ...record });
	};

	const prevTableDataRef = useRef<string>(undefined);

	useEffect(() => {
		if (tableData.length > 0) {
			const currentTableData = JSON.stringify(tableData);

			if (currentTableData !== prevTableDataRef.current) {
				logEvent(`MQ Overview Page: List rendered`, {
					dataRender: tableData.length,
				});
				prevTableDataRef.current = currentTableData;
			}
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [JSON.stringify(tableData)]);

	const isEmpty = filteredData.length === 0;

	const emptyState = (
		<div className={styles.empty}>
			{!isLoading && (
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="inherit"
					as="span"
					textOverflow="wrap"
				>
					No data
				</Typography>
			)}
		</div>
	);

	return (
		<div className={styles.container}>
			<Input.Search
				className={styles.search}
				placeholder="Search across all columns"
				data-testid="mq-overview-search"
				onChange={(e): void => setSearchText(e.target.value)}
				value={searchText}
				allowClear
			/>
			<div data-testid="mq-overview-table">
				<Spin
					spinning={isLoading}
					indicator={<Loader size={14} className="animate-spin" />}
				>
					{tableData.length === 0 ? (
						emptyState
					) : (
						<>
							<TanStackTable<RowData>
								// TanStackTable keeps the last rows when given none; remounting drops them.
								key={isEmpty ? 'without-rows' : 'with-rows'}
								ref={tableRef}
								className={styles.table}
								columns={tableColumns}
								columnStorageKey={COLUMN_STORAGE_KEY}
								data={pageData}
								getRowKey={getRowKey}
								defaultOrderBy={orderBy}
								onSort={handleSort}
								onRowClick={handleRowClick}
								paginationClassname={styles.pagination}
								pagination={{
									total: filteredData.length,
									defaultPage: currentPage,
									defaultLimit: PAGE_SIZE,
									showPageSize: false,
									showTotalCount: filteredData.length > PAGE_SIZE,
									onPageChange: setPage,
								}}
								disableVirtualScroll
							/>
							{isEmpty && emptyState}
						</>
					)}
				</Spin>
			</div>
		</div>
	);
}
