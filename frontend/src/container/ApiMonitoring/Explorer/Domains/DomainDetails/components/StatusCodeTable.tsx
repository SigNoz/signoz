import { useMemo } from 'react';
import { UseQueryResult } from '@tanstack/react-query';
import { Typography } from '@signozhq/ui/typography';
import TanStackTable from 'components/TanStackTableView';
import {
	EndPointStatusCodeData,
	endPointStatusCodeColumns,
	getFormattedEndPointStatusCodeData,
} from 'container/ApiMonitoring/utils';
import { useSortedRows } from 'container/ApiMonitoring/useSortedRows';
import { SuccessResponse } from 'types/api';

import emptyStateUrl from '@/assets/Icons/emptyState.svg';

import ErrorState from './ErrorState';

function StatusCodeTable({
	endPointStatusCodeDataQuery,
}: {
	endPointStatusCodeDataQuery: UseQueryResult<SuccessResponse<any>, unknown>;
}): JSX.Element {
	const { isLoading, isRefetching, isError, data, refetch } =
		endPointStatusCodeDataQuery;

	const statusCodeData = useMemo(() => {
		if (isLoading || isRefetching || isError) {
			return [];
		}

		return getFormattedEndPointStatusCodeData(
			data?.payload?.data?.result[0].table.rows,
		);
	}, [data?.payload?.data?.result, isLoading, isRefetching, isError]);

	const { sortedRows, orderBy, onSort } = useSortedRows(
		statusCodeData,
		endPointStatusCodeColumns,
	);
	const isTableLoading = isLoading || isRefetching;

	if (isError) {
		return <ErrorState refetch={refetch} />;
	}

	return (
		<div
			className="status-code-table-container"
			data-testid="endpoint-status-code-table"
			aria-busy={isTableLoading}
		>
			<TanStackTable<EndPointStatusCodeData>
				columns={endPointStatusCodeColumns}
				data={sortedRows}
				orderBy={orderBy}
				onSort={onSort}
				isLoading={isTableLoading}
				emptyContent={
					<div className="no-status-code-data-message-container">
						<div className="no-status-code-data-message-content">
							<img
								src={emptyStateUrl}
								alt="thinking-emoji"
								className="empty-state-svg"
							/>

							<div className="no-status-code-data-message">
								<Typography
									variant="paragraph"
									size="base"
									weight="regular"
									color="inherit"
									as="p"
									textOverflow="wrap"
								>
									This query had no results. Edit your query and try again!
								</Typography>
							</div>
						</div>
					</div>
				}
				getRowKey={(row): string => row.key}
				enableAlternatingRowColors
				disableVirtualScroll
			/>
		</div>
	);
}

export default StatusCodeTable;
