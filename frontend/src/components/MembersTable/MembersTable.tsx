import { useCallback } from 'react';
import { Pagination } from '@signozhq/ui/pagination';
import NoResultsEmptyState from 'components/Alerts/NoResultsEmptyState/NoResultsEmptyState';
import TanStackTable, { type SortState } from 'components/TanStackTableView';
import type { MemberStatus } from 'container/MembersSettings/utils';

import MembersEmptyState from './MembersEmptyState';
import { MEMBERS_COLUMNS, MEMBERS_TABLE_QUERY_PARAMS } from './table.config';
import { getMemberRowKey, getMemberRowTestId } from './utils';

import styles from './MembersTable.module.scss';

export interface MemberRow {
	id: string;
	name?: string;
	email: string;
	status: MemberStatus;
	joinedOn: string | null;
	updatedAt?: string | null;
}

interface MembersTableProps {
	data: MemberRow[];
	loading: boolean;
	total: number;
	currentPage: number;
	pageSize: number;
	// The list is narrowed past its default view, so an empty page is "no matches".
	isFiltered: boolean;
	onClearSearch: () => void;
	onPageChange: (page: number) => void;
	onRowClick?: (member: MemberRow) => void;
	// The table writes the sort to the URL itself; this only reports the change.
	onSortChange: (next: SortState | null) => void;
}

function MembersTable({
	data,
	loading,
	total,
	currentPage,
	pageSize,
	isFiltered,
	onClearSearch,
	onPageChange,
	onRowClick,
	onSortChange,
}: MembersTableProps): JSX.Element {
	const handleRowClick = useCallback(
		(row: MemberRow): void => onRowClick?.(row),
		[onRowClick],
	);

	const isEmpty = !loading && data.length === 0;

	return (
		<div className={styles.wrapper}>
			{isEmpty &&
				(isFiltered ? (
					<NoResultsEmptyState
						title="No matching members"
						subtitle="No members match your search. Try adjusting your search criteria."
						onClear={onClearSearch}
						clearButtonText="Clear Search"
					/>
				) : (
					<MembersEmptyState />
				))}
			{!isEmpty && (
				<TanStackTable<MemberRow>
					columns={MEMBERS_COLUMNS}
					data={data}
					isLoading={loading}
					skeletonRowCount={5}
					getRowKey={getMemberRowKey}
					getRowTestId={getMemberRowTestId}
					onRowClick={handleRowClick}
					onSort={onSortChange}
					enableQueryParams={MEMBERS_TABLE_QUERY_PARAMS}
					enableAlternatingRowColors
					cellTypographySize="medium"
					disableVirtualScroll
					className={styles.table}
				/>
			)}
			{total > pageSize && (
				<div className={styles.pagination}>
					<Pagination
						testId="members-table-pagination"
						current={currentPage}
						pageSize={pageSize}
						total={total}
						onPageChange={onPageChange}
					/>
				</div>
			)}
		</div>
	);
}

export default MembersTable;
