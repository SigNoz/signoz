import type { TableColumnDef } from 'components/TanStackTableView';
import { ServiceAccountRow } from 'container/ServiceAccountsSettings/utils';

import { NameEmailCell, StatusBadge } from './utils';

import styles from './ServiceAccountsTable.module.scss';

const STATIC_COLUMN = {
	enableMove: false,
	enableResize: false,
	enableRemove: false,
	canBeHidden: false,
} as const;

export const SA_COLUMNS: TableColumnDef<ServiceAccountRow>[] = [
	{
		...STATIC_COLUMN,
		id: 'name',
		header: (): JSX.Element => (
			<span className={styles.headerLabel}>Name / Email</span>
		),
		accessorKey: 'name',
		cell: ({ row }): JSX.Element => (
			<NameEmailCell id={row.id} name={row.name} email={row.email} />
		),
	},
	{
		...STATIC_COLUMN,
		id: 'status',
		header: (): JSX.Element => <span className={styles.headerLabel}>Status</span>,
		accessorKey: 'status',
		width: { fixed: 120, passLastColumnFill: true },
		cell: ({ row }): JSX.Element => <StatusBadge status={row.status} />,
	},
];
