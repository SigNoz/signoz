import { type Ref, useCallback } from 'react';
import type { TableColumnDef } from 'components/TanStackTableView';
import TanStackTable from 'components/TanStackTableView';
import type {
	PaginationProps,
	SortState,
	TanStackTableHandle,
	TanstackTableQueryParamsConfig,
} from 'components/TanStackTableView/types';

import type { NotificationTemplate } from '../../types';

import styles from './TemplatesTable.module.scss';

const getRowId = (template: NotificationTemplate): string => template.id;

interface TemplatesTableProps {
	tableRef?: Ref<TanStackTableHandle>;
	templates: NotificationTemplate[];
	columns: TableColumnDef<NotificationTemplate>[];
	onRowClick: (template: NotificationTemplate) => void;
	onRowClickNewTab?: (template: NotificationTemplate) => void;
	defaultSort?: SortState | null;
	onSort?: (sort: SortState | null) => void;
	enableQueryParams?: TanstackTableQueryParamsConfig;
	pagination?: PaginationProps;
	isLoading?: boolean;
	columnStorageKey?: string;
	/** Prefixes each row's test id with the row's template id. */
	rowTestIdPrefix: string;
	testId: string;
}

/** Notification templates in the table every alert configuration list uses. */
function TemplatesTable({
	tableRef,
	templates,
	columns,
	onRowClick,
	onRowClickNewTab,
	defaultSort,
	onSort,
	enableQueryParams,
	pagination,
	isLoading,
	columnStorageKey,
	rowTestIdPrefix,
	testId,
}: TemplatesTableProps): JSX.Element {
	const getRowTestId = useCallback(
		(row: NotificationTemplate): string => `${rowTestIdPrefix}-${row.id}`,
		[rowTestIdPrefix],
	);

	return (
		<div className={styles.tableContainer}>
			<TanStackTable<NotificationTemplate>
				ref={tableRef}
				data={templates}
				columns={columns}
				isLoading={isLoading}
				getRowKey={getRowId}
				getItemKey={getRowId}
				getRowTestId={getRowTestId}
				onRowClick={onRowClick}
				onRowClickNewTab={onRowClickNewTab}
				defaultSort={defaultSort}
				onSort={onSort}
				enableQueryParams={enableQueryParams}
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
