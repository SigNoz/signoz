import { useCallback, useMemo, useRef } from 'react';
import { Info } from '@signozhq/icons';
import { Pagination } from '@signozhq/ui/pagination';
import { Spinner } from '@signozhq/ui/spinner';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Typography } from '@signozhq/ui/typography';
import { Querybuildertypesv5OrderDirectionDTO } from 'api/generated/services/sigNoz.schemas';
import ErrorInPlace from 'components/ErrorInPlace/ErrorInPlace';
import TanStackTable, { type SortState } from 'components/TanStackTableView';

import emptyStateUrl from '@/assets/Icons/emptyState.svg';

import { MetricsListItemRowData, MetricsTableProps } from './types';
import { getMetricsTableColumns } from './utils';

const PAGE_SIZE_OPTIONS = { items: [10, 20, 50, 100] };

const getRowKey = (row: MetricsListItemRowData): string => row.key;
const getRowTestId = (row: MetricsListItemRowData): string =>
	`metrics-table-row-${row.key}`;

function MetricsTable({
	isLoading,
	isError,
	error,
	data,
	pageSize,
	currentPage,
	onPaginationChange,
	setOrderBy,
	totalCount,
	openMetricDetails,
	queryFilterExpression,
	onFilterChange,
}: MetricsTableProps): JSX.Element {
	// The row callbacks of the table carry no event, and modifier clicks open a new tab.
	const clickEventRef = useRef<React.MouseEvent>(undefined);
	// Changing the page size also reports page 1, before `pageSize` has updated.
	const pageSizeRef = useRef(pageSize);
	pageSizeRef.current = pageSize;

	const columns = useMemo(
		() => getMetricsTableColumns(queryFilterExpression, onFilterChange),
		[queryFilterExpression, onFilterChange],
	);

	const handleSort = useCallback(
		(sort: SortState | null): void => {
			setOrderBy({
				key: {
					name: sort?.columnName ?? 'samples',
				},
				direction:
					sort?.order === 'asc'
						? Querybuildertypesv5OrderDirectionDTO.asc
						: Querybuildertypesv5OrderDirectionDTO.desc,
			});
		},
		[setOrderBy],
	);

	const handleRowClick = useCallback(
		(row: MetricsListItemRowData): void =>
			openMetricDetails(row.key, 'list', clickEventRef.current),
		[openMetricDetails],
	);

	return (
		<div className="metrics-table-container">
			<div className="metrics-table-title" data-testid="metrics-table-title">
				<Typography
					variant="label"
					size="large"
					weight="bold"
					color="inherit"
					as="h4"
					marginTop={4}
					marginBottom={8}
					textOverflow="wrap"
				>
					List View
				</Typography>
				<Tooltip
					title="The table displays all metrics in the selected time range. Each row represents a unique metric, and its metric name, and metadata like description, type, unit, and samples/timeseries cardinality observed in the selected time range."
					side="right"
				>
					<span>
						<Info size={16} />
					</span>
				</Tooltip>
			</div>
			{isError && error ? (
				<ErrorInPlace error={error} />
			) : (
				<>
					<div
						className="metrics-table-body"
						data-testid="metrics-table"
						aria-busy={isLoading}
						onClickCapture={(event): void => {
							clickEventRef.current = event;
						}}
					>
						<TanStackTable<MetricsListItemRowData>
							columns={columns}
							data={data}
							getRowKey={getRowKey}
							getRowTestId={getRowTestId}
							onSort={handleSort}
							onRowClick={handleRowClick}
							onRowClickNewTab={handleRowClick}
							disableVirtualScroll
						/>
						{isLoading && (
							<div
								className="metrics-table-loading"
								data-testid="metrics-table-loading-state"
								role="status"
								aria-label="Loading"
							>
								<Spinner />
							</div>
						)}
						{!isLoading && data.length === 0 && (
							<div
								className="no-metrics-message-container"
								data-testid="metrics-table-empty-state"
							>
								<img
									src={emptyStateUrl}
									alt="thinking-emoji"
									className="empty-state-svg"
								/>
								<Typography
									variant="paragraph"
									size="base"
									weight="regular"
									color="inherit"
									as="span"
									textOverflow="wrap"
								>
									This query had no results. Edit your query and try again!
								</Typography>
							</div>
						)}
					</div>
					{totalCount > 0 && (
						<div className="metrics-table-pagination">
							<Pagination
								testId="metrics-table-pagination"
								current={currentPage}
								pageSize={pageSize}
								total={totalCount}
								pageSizeOptions={PAGE_SIZE_OPTIONS}
								onPageChange={(page): void =>
									onPaginationChange(page, pageSizeRef.current)
								}
								onPageSizeChange={(size): void => {
									pageSizeRef.current = size;
								}}
							/>
						</div>
					)}
				</>
			)}
		</div>
	);
}

export default MetricsTable;
