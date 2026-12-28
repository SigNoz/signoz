import type {
	TableColumnDef,
	TanstackTableQueryParamsConfig,
} from 'components/TanStackTableView';
import { MEMBERS_QUERY_PARAMS } from 'container/MembersSettings/constants';

import JoinedOnCell from './JoinedOnCell';
import type { MemberRow } from './MembersTable';
import NameEmailCell from './NameEmailCell';
import StatusBadge from './StatusBadge';

import styles from './MembersTable.module.scss';

const STATIC_COLUMN = {
	enableMove: false,
	enableResize: false,
	enableRemove: false,
	canBeHidden: false,
} as const;

export const MEMBERS_TABLE_QUERY_PARAMS: TanstackTableQueryParamsConfig = {
	orderBy: MEMBERS_QUERY_PARAMS.ORDER_BY,
};

export const MEMBERS_COLUMNS: TableColumnDef<MemberRow>[] = [
	{
		...STATIC_COLUMN,
		id: 'name',
		header: (): JSX.Element => (
			<span className={styles.headerLabel}>Name / Email</span>
		),
		accessorKey: 'name',
		enableSort: true,
		width: { default: '100%' },
		cell: ({ row }): JSX.Element => (
			<NameEmailCell name={row.name} email={row.email} />
		),
	},
	{
		...STATIC_COLUMN,
		id: 'status',
		header: (): JSX.Element => <span className={styles.headerLabel}>Status</span>,
		accessorKey: 'status',
		width: { fixed: 120 },
		cell: ({ row }): JSX.Element => <StatusBadge status={row.status} />,
	},
	{
		...STATIC_COLUMN,
		id: 'joinedOn',
		header: (): JSX.Element => (
			<span className={styles.headerLabel}>Joined On</span>
		),
		accessorKey: 'joinedOn',
		enableSort: true,
		width: { fixed: 210, ignoreLastColumnFill: true },
		cell: ({ row }): JSX.Element => <JoinedOnCell joinedOn={row.joinedOn} />,
	},
];
