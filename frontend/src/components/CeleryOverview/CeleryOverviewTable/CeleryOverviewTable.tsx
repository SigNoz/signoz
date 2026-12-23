import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';
import { Popover, usePopoverHandle } from '@signozhq/ui/popover';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Progress } from '@signozhq/ui/progress';
import { Typography } from '@signozhq/ui/typography';
import logEvent from 'api/common/logEvent';
import TanStackTable, {
	type SortState,
	type TableColumnDef,
	type TanStackTableHandle,
} from 'components/TanStackTableView';
import { LOCALSTORAGE } from 'constants/localStorage';
import { formatNumericValue } from 'utils/numericUtils';

import { useQueueOverview } from './useQueueOverview';

import './CeleryOverviewTable.styles.scss';

const PAGE_SIZE = 20;

export type RowData = {
	key: string | number;
	[key: string]: string | number;
};

function ProgressRender(item: string | number): JSX.Element {
	const percent = Number(Number(item).toFixed(1));
	return (
		<div className="progress-container">
			<div className="progress-bar">
				<Progress
					percent={percent}
					showInfo
					color={
						percent >= 90 ? 'highlight-danger' : percent >= 60 ? 'warning' : 'success'
					}
				/>
			</div>
		</div>
	);
}

function ColumnSearch({
	columnId,
	value,
	onSearch,
	onReset,
}: {
	columnId: string;
	value: string;
	onSearch: (columnId: string, value: string) => void;
	onReset: (columnId: string) => void;
}): JSX.Element {
	const handle = usePopoverHandle();
	const [draft, setDraft] = useState(value);
	const label = `Filter ${columnId}`;

	const handleSearch = (): void => {
		onSearch(columnId, draft);
		handle.close();
	};

	return (
		// Events from the portalled popover bubble through React to the header cell.
		<span
			onMouseDown={(e): void => e.stopPropagation()}
			onClick={(e): void => e.stopPropagation()}
			onKeyDown={(e): void => e.stopPropagation()}
		>
			<Popover
				handle={handle}
				nativeButton
				side="bottom"
				align="end"
				aria-label={label}
				trigger={
					<Button
						type="button"
						variant="ghost"
						color="secondary"
						size="sm"
						icon
						aria-label={label}
						testId={`celery-overview-filter-${columnId}`}
					>
						<Search size={14} color={value ? 'var(--primary)' : undefined} />
					</Button>
				}
			>
				<div className="column-search">
					<Input
						autoFocus
						placeholder={`Search ${columnId}`}
						value={draft}
						onChange={(e): void => setDraft(e.target.value)}
						onKeyDown={(e): void => {
							if (e.key === 'Enter') {
								handleSearch();
							}
						}}
					/>
					<div className="column-search-actions">
						<Button
							variant="solid"
							color="primary"
							size="sm"
							prefix={<Search size="md" />}
							onClick={handleSearch}
						>
							Search
						</Button>
						<Button
							variant="outlined"
							color="secondary"
							size="sm"
							onClick={(): void => {
								setDraft('');
								onReset(columnId);
								handle.close();
							}}
						>
							Reset
						</Button>
						<Button
							variant="link"
							color="primary"
							size="sm"
							onClick={(): void => handle.close()}
						>
							close
						</Button>
					</div>
				</div>
			</Popover>
		</span>
	);
}

type ColumnSpec = {
	id: string;
	title: string;
	width: number;
	pin?: 'left';
	isNumeric?: boolean;
	render: (value: string | number) => JSX.Element | string;
};

function renderText(value: string | number): JSX.Element {
	return (
		<Tooltip side="top" align="start" title={value}>
			<span className="cell-text">{value}</span>
		</Tooltip>
	);
}

const COLUMN_SPECS: ColumnSpec[] = [
	{
		id: 'service_name',
		title: 'SERVICE NAME',
		width: 200,
		pin: 'left',
		render: renderText,
	},
	{ id: 'span_name', title: 'SPAN NAME', width: 200, render: renderText },
	{
		id: 'messaging_system',
		title: 'MESSAGING SYSTEM',
		width: 200,
		render: renderText,
	},
	{ id: 'destination', title: 'DESTINATION', width: 200, render: renderText },
	{ id: 'kind_string', title: 'KIND', width: 130, render: renderText },
	{
		id: 'error_percentage',
		title: 'ERROR %',
		width: 200,
		isNumeric: true,
		render: ProgressRender,
	},
	{
		id: 'p95_latency',
		title: 'LATENCY (P95) in ms',
		width: 160,
		isNumeric: true,
		render: formatNumericValue,
	},
	{
		id: 'throughput',
		title: 'THROUGHPUT (ops/s)',
		width: 180,
		isNumeric: true,
		render: formatNumericValue,
	},
];

const includesText = (
	value: string | number | undefined,
	search: string,
): boolean =>
	value !== undefined &&
	value.toString().toLowerCase().includes(search.toLowerCase());

function sortRows(rows: RowData[], sort: SortState | null): RowData[] {
	const spec = COLUMN_SPECS.find(({ id }) => id === sort?.columnName);
	if (!sort || !spec) {
		return rows;
	}
	const direction = sort.order === 'asc' ? 1 : -1;
	return [...rows].sort((a, b) => {
		const result = spec.isNumeric
			? Number(a[spec.id]) - Number(b[spec.id])
			: String(a[spec.id]).localeCompare(String(b[spec.id]));
		return result * direction;
	});
}

export default function CeleryOverviewTable({
	onRowClick,
}: {
	onRowClick: (record: RowData) => void;
}): JSX.Element {
	const { data, isFetching: isLoading } = useQueueOverview();
	const tableData = useMemo(() => data ?? [], [data]);

	const tableRef = useRef<TanStackTableHandle>(null);
	const [page, setPage] = useState(1);
	const [searchText, setSearchText] = useState('');
	const [columnSearch, setColumnSearch] = useState<Record<string, string>>({});
	const [sort, setSort] = useState<SortState | null>({
		columnName: 'error_percentage',
		order: 'desc',
	});

	const goToFirstPage = (): void => {
		tableRef.current?.goToPage(1);
	};

	const handleSearchText = (value: string): void => {
		setSearchText(value);
		goToFirstPage();
	};

	const handleColumnSearch = (columnId: string, value: string): void => {
		setColumnSearch((prev) => ({ ...prev, [columnId]: value }));
		handleSearchText(value);
	};

	const handleColumnReset = (columnId: string): void => {
		setColumnSearch((prev) => ({ ...prev, [columnId]: '' }));
		handleSearchText('');
	};

	const columns: TableColumnDef<RowData>[] =
		tableData.length === 0
			? []
			: COLUMN_SPECS.map((spec) => ({
					id: spec.id,
					header: spec.title,
					accessorFn: (row): string | number => row[spec.id],
					cell: ({ row }): JSX.Element | string => spec.render(row[spec.id]),
					headerFilter: (): JSX.Element => (
						<ColumnSearch
							columnId={spec.id}
							value={columnSearch[spec.id] ?? ''}
							onSearch={handleColumnSearch}
							onReset={handleColumnReset}
						/>
					),
					width: { default: spec.width, min: spec.width },
					pin: spec.pin,
					enableSort: true,
					enableRemove: false,
				}));

	const handleRowClick = (record: RowData): void => {
		onRowClick(record);
		logEvent('MQ Overview Page: Right Panel', { ...record });
	};

	const filteredData = useMemo(() => {
		const rows = tableData.filter(
			(record) =>
				(!searchText ||
					Object.values(record).some((value) => includesText(value, searchText))) &&
				Object.entries(columnSearch).every(
					([columnId, value]) => !value || includesText(record[columnId], value),
				),
		);
		return sortRows(rows, sort);
	}, [tableData, searchText, columnSearch, sort]);

	const pageData = filteredData.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

	const prevTableDataRef = useRef<string>();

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

	return (
		<div className="celery-overview-table-container">
			<div className="search-all">
				<Input
					placeholder="Search across all columns"
					prefix={<Search size="md" />}
					onChange={(e): void => handleSearchText(e.target.value)}
					value={searchText}
					suffix={
						searchText ? (
							<Button
								variant="ghost"
								color="secondary"
								size="sm"
								icon
								aria-label="Clear search"
								onClick={(): void => handleSearchText('')}
							>
								<X size="md" />
							</Button>
						) : undefined
					}
				/>
			</div>
			<TanStackTable<RowData>
				ref={tableRef}
				testId="mq-overview-table"
				className="celery-overview-table"
				columns={columns}
				data={pageData}
				columnStorageKey={LOCALSTORAGE.CELERY_OVERVIEW_COLUMNS}
				getRowKey={(row): string => String(row.key)}
				isLoading={isLoading}
				orderBy={sort}
				onSort={(value): void => {
					setSort(value);
					goToFirstPage();
				}}
				pagination={{
					total: filteredData.length,
					defaultLimit: PAGE_SIZE,
					showPageSize: false,
					showTotalCount: filteredData.length > PAGE_SIZE,
					onPageChange: setPage,
				}}
				paginationClassname="celery-overview-pagination"
				onRowClick={handleRowClick}
				getRowClassName={(): string => 'clickable-row'}
				emptyContent={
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
				}
				disableVirtualScroll
			/>
		</div>
	);
}
