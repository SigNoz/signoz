import { useMemo, useState } from 'react';
import { UseQueryResult } from '@tanstack/react-query';
import { Spinner } from '@signozhq/ui/spinner';
import { Typography } from '@signozhq/ui/typography';
import TanStackTable from 'components/TanStackTableView';
import { QueryParams } from 'constants/query';
import {
	dependentServicesColumns,
	DependentServicesData,
	getFormattedDependentServicesData,
} from 'container/ApiMonitoring/utils';
import { useSortedRows } from 'container/ApiMonitoring/useSortedRows';
import { UnfoldVertical } from '@signozhq/icons';
import { SuccessResponse } from 'types/api';
import { openInNewTab } from 'utils/navigation';

import emptyStateUrl from '@/assets/Icons/emptyState.svg';

import ErrorState from './ErrorState';

import '../DomainDetails.styles.scss';

interface DependentServicesProps {
	dependentServicesQuery: UseQueryResult<SuccessResponse<any>, unknown>;
	timeRange: {
		startTime: number;
		endTime: number;
	};
}

function DependentServices({
	dependentServicesQuery,
	timeRange,
}: DependentServicesProps): JSX.Element {
	const { data, refetch, isError, isLoading, isRefetching } =
		dependentServicesQuery;

	const [isExpanded, setIsExpanded] = useState<boolean>(false);

	const handleShowMoreClick = (): void => {
		setIsExpanded((prev) => !prev);
	};

	const dependentServicesData = useMemo(
		(): DependentServicesData[] =>
			getFormattedDependentServicesData(data?.payload?.data?.result[0].table.rows),
		[data],
	);

	const { sortedRows, orderBy, onSort } = useSortedRows(
		dependentServicesData,
		dependentServicesColumns,
	);

	const handleRowClick = (record: DependentServicesData): void => {
		const serviceName =
			record.serviceData.serviceName && record.serviceData.serviceName !== '-'
				? record.serviceData.serviceName
				: '';
		const urlQuery = new URLSearchParams();
		urlQuery.set(QueryParams.startTime, timeRange.startTime.toString());
		urlQuery.set(QueryParams.endTime, timeRange.endTime.toString());
		openInNewTab(`/services/${serviceName}?${urlQuery.toString()}`);
	};

	if (isError) {
		return <ErrorState refetch={refetch} />;
	}

	return (
		<div className="top-services-content">
			<div
				className="dependent-services-container"
				data-testid="dependent-services-table"
				aria-busy={isLoading || isRefetching}
			>
				<TanStackTable<DependentServicesData>
					columns={dependentServicesColumns}
					data={isExpanded ? sortedRows : sortedRows.slice(0, 5)}
					orderBy={orderBy}
					onSort={onSort}
					isLoading={isLoading}
					skeletonRowCount={5}
					emptyContent={
						isRefetching ? null : (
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
						)
					}
					getRowKey={(row): string => row.key}
					getRowTestId={(row): string =>
						`dependent-services-row-${row.serviceData?.serviceName}`
					}
					onRowClick={handleRowClick}
					disableVirtualScroll
				/>
				{isRefetching && (
					<div className="api-monitoring-table-spinner">
						<Spinner size={20} role="status" aria-label="Loading" />
					</div>
				)}

				{dependentServicesData.length > 5 && (
					<div
						className="top-services-load-more"
						onClick={handleShowMoreClick}
						onKeyDown={(e): void => {
							if (e.key === 'Enter') {
								handleShowMoreClick();
							}
						}}
						role="button"
						tabIndex={0}
					>
						<UnfoldVertical size={14} />
						{isExpanded ? 'Show less...' : 'Show more...'}
					</div>
				)}
			</div>
		</div>
	);
}

export default DependentServices;
