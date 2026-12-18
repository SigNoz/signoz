import type { TableColumnDef } from 'components/TanStackTableView';
import TanStackTable from 'components/TanStackTableView';
import type {
	PaginationProps,
	SortState,
} from 'components/TanStackTableView/types';

import type { NotificationTemplate } from '../../types';

import styles from './TemplatesTable.module.scss';

interface TemplatesTableProps {
	templates: NotificationTemplate[];
	columns: TableColumnDef<NotificationTemplate>[];
	onRowClick: (template: NotificationTemplate) => void;
	onRowClickNewTab?: (template: NotificationTemplate) => void;
	onSort?: (sort: SortState | null) => void;
	pagination?: PaginationProps;
	isLoading?: boolean;
	columnStorageKey?: string;
	/** Prefixes each row's test id with the row's template id. */
	rowTestIdPrefix: string;
	testId: string;
}

/** Notification templates in the table every alert configuration list uses. */
function TemplatesTable({
	templates,
	columns,
	onRowClick,
	onRowClickNewTab,
	onSort,
	pagination,
	isLoading,
	columnStorageKey,
	rowTestIdPrefix,
	testId,
}: TemplatesTableProps): JSX.Element {
	return (
		<div className={styles.tableContainer}>
			<TanStackTable<NotificationTemplate>
				data={templates}
				columns={columns}
				isLoading={isLoading}
				getRowKey={(row): string => row.id}
				getItemKey={(row): string => row.id}
				getRowTestId={(row): string => `${rowTestIdPrefix}-${row.id}`}
				onRowClick={onRowClick}
				onRowClickNewTab={onRowClickNewTab}
				onSort={onSort}
				pagination={pagination}
				paginationClassname={styles.paginationContainer}
				columnStorageKey={columnStorageKey}
				enableAlternatingRowColors
				disableVirtualScroll
				plainTextCellLineClamp={1}
				testId={testId}
			/>
		</div>
	);
}

export default TemplatesTable;
