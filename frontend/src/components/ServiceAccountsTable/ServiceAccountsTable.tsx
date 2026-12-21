import React from 'react';
import { Pagination } from '@signozhq/ui/pagination';
import { Table } from 'antd';
import NoResultsEmptyState from 'components/Alerts/NoResultsEmptyState/NoResultsEmptyState';
import {
	SA_PAGE_SIZE,
	SA_QUERY_PARAMS,
} from 'container/ServiceAccountsSettings/constants';
import { SERVICE_ACCOUNTS_DEFAULT_QUERY } from 'container/ServiceAccountsSettings/list.config';
import { ServiceAccountRow } from 'container/ServiceAccountsSettings/utils';
import { parseAsInteger, parseAsString, useQueryState } from 'nuqs';

import { columns, ServiceAccountsEmptyState } from './utils';

import './ServiceAccountsTable.styles.scss';

interface ServiceAccountsTableProps {
	data: ServiceAccountRow[];
	total: number;
	loading: boolean;
	onClearSearch: () => void;
	onRowClick?: (row: ServiceAccountRow) => void;
}

function ServiceAccountsTable({
	data,
	total,
	loading,
	onClearSearch,
	onRowClick,
}: ServiceAccountsTableProps): JSX.Element {
	const [currentPage, setPage] = useQueryState(
		SA_QUERY_PARAMS.PAGE,
		parseAsInteger.withDefault(1),
	);
	const [searchQuery] = useQueryState(
		SA_QUERY_PARAMS.SEARCH,
		parseAsString.withDefault(SERVICE_ACCOUNTS_DEFAULT_QUERY),
	);

	return (
		<div className="sa-table-wrapper">
			{/* Todo: use new table component from periscope when ready */}
			<Table<ServiceAccountRow>
				columns={columns}
				dataSource={data}
				rowKey="id"
				loading={loading}
				pagination={false}
				rowClassName={(_, index): string =>
					index % 2 === 0 ? 'sa-table-row--tinted' : ''
				}
				showSorterTooltip={false}
				locale={{
					emptyText:
						searchQuery !== SERVICE_ACCOUNTS_DEFAULT_QUERY ? (
							<NoResultsEmptyState
								title="No matching service accounts"
								subtitle="No service accounts match your search. Try adjusting your search criteria."
								onClear={onClearSearch}
								clearButtonText="Clear Search"
							/>
						) : (
							<ServiceAccountsEmptyState />
						),
				}}
				className="sa-table"
				onRow={(
					record,
				): {
					'data-testid': string;
					onClick?: () => void;
					onKeyDown?: (e: React.KeyboardEvent<HTMLElement>) => void;
					style?: React.CSSProperties;
					tabIndex?: number;
					role?: string;
					'aria-label'?: string;
				} => {
					if (!onRowClick) {
						return { 'data-testid': `sa-row-${record.id}` };
					}

					return {
						'data-testid': `sa-row-${record.id}`,
						onClick: (): void => onRowClick(record),
						onKeyDown: (e: React.KeyboardEvent<HTMLElement>): void => {
							if (e.key === 'Enter' || e.key === ' ') {
								e.preventDefault();
								onRowClick(record);
							}
						},
						style: { cursor: 'pointer' },
						tabIndex: 0,
						role: 'button',
						'aria-label': `View service account ${record.name || record.email}`,
					};
				}}
			/>
			{total > SA_PAGE_SIZE && (
				<div className="sa-table-pagination">
					<Pagination
						testId="sa-table-pagination"
						current={currentPage}
						pageSize={SA_PAGE_SIZE}
						total={total}
						onPageChange={(page: number): void => void setPage(page)}
					/>
				</div>
			)}
		</div>
	);
}

export default ServiceAccountsTable;
