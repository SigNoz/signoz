import { useMemo } from 'react';
import { Pagination } from '@signozhq/ui/pagination';
import logEvent from 'api/common/logEvent';
import TanStackTable from 'components/TanStackTableView';
import type { TableColumnDef } from 'components/TanStackTableView/types';

import { DashboardListEvents } from 'pages/DashboardsListPage/constants/events';

import type { DashboardListItem } from '../../utils/helpers';
import DashboardRow from '../DashboardRow/DashboardRow';

import styles from './DashboardsList.module.scss';

interface Props {
	dashboards: DashboardListItem[];
	page: number;
	pageSize: number;
	total: number;
	onPageChange: (page: number) => void;
	showUpdatedAt: boolean;
	showUpdatedBy: boolean;
	loading: boolean;
}

const getDashboardRowKey = (dashboard: DashboardListItem): string =>
	dashboard.id;

function DashboardsListContent({
	dashboards,
	page,
	pageSize,
	total,
	onPageChange,
	showUpdatedAt,
	showUpdatedBy,
	loading,
}: Props): JSX.Element {
	const columns: TableColumnDef<DashboardListItem>[] = useMemo(
		() => [
			{
				id: 'dashboard',
				header: 'Dashboards',
				enableMove: false,
				enableResize: false,
				enableRemove: false,
				canBeHidden: false,
				cell: ({ row, rowIndex }): JSX.Element => (
					<DashboardRow
						dashboard={row}
						index={rowIndex}
						showUpdatedAt={showUpdatedAt}
						showUpdatedBy={showUpdatedBy}
					/>
				),
			},
		],
		[showUpdatedAt, showUpdatedBy],
	);

	const handlePageChange = (pageNumber: number): void => {
		void logEvent(DashboardListEvents.Paginated, { pageNumber });
		onPageChange(pageNumber);
	};

	return (
		<>
			<TanStackTable<DashboardListItem>
				columns={columns}
				data={dashboards}
				getRowKey={getDashboardRowKey}
				isLoading={loading}
				showHeader={false}
				disableVirtualScroll
				className={styles.table}
			/>
			{total > pageSize && (
				<div className={styles.pagination}>
					<Pagination
						testId="dashboards-list-pagination"
						current={page}
						pageSize={pageSize}
						total={total}
						showTotal={false}
						align="end"
						onPageChange={handlePageChange}
					/>
				</div>
			)}
		</>
	);
}

export default DashboardsListContent;
