import { useCallback } from 'react';
import { Pagination } from '@signozhq/ui/pagination';
import NoResultsEmptyState from 'components/Alerts/NoResultsEmptyState/NoResultsEmptyState';
import TanStackTable from 'components/TanStackTableView';
import {
	SA_PAGE_SIZE,
	SA_QUERY_PARAMS,
} from 'container/ServiceAccountsSettings/constants';
import { SERVICE_ACCOUNTS_DEFAULT_QUERY } from 'container/ServiceAccountsSettings/list.config';
import { ServiceAccountRow } from 'container/ServiceAccountsSettings/utils';
import { parseAsInteger, parseAsString, useQueryState } from 'nuqs';

import { SA_COLUMNS } from './table.config';
import {
	getSARowKey,
	getSARowTestId,
	ServiceAccountsEmptyState,
} from './utils';

import styles from './ServiceAccountsTable.module.scss';

import './ServiceAccountsTable.styles.scss';

interface ServiceAccountsTableProps {
	data: ServiceAccountRow[];
	total: number;
	loading: boolean;
	onClearSearch: () => void;
	onRowClick: (row: ServiceAccountRow) => void;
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

	const handleRowClick = useCallback(
		(row: ServiceAccountRow): void => onRowClick(row),
		[onRowClick],
	);

	const isEmpty = !loading && data.length === 0;

	return (
		<div className="sa-table-wrapper">
			{isEmpty &&
				(searchQuery !== SERVICE_ACCOUNTS_DEFAULT_QUERY ? (
					<NoResultsEmptyState
						title="No matching service accounts"
						subtitle="No service accounts match your search. Try adjusting your search criteria."
						onClear={onClearSearch}
						clearButtonText="Clear Search"
					/>
				) : (
					<ServiceAccountsEmptyState />
				))}
			{!isEmpty && (
				<TanStackTable<ServiceAccountRow>
					columns={SA_COLUMNS}
					data={data}
					isLoading={loading}
					skeletonRowCount={5}
					getRowKey={getSARowKey}
					getRowTestId={getSARowTestId}
					onRowClick={handleRowClick}
					enableAlternatingRowColors
					disableVirtualScroll
					className={styles.table}
				/>
			)}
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
