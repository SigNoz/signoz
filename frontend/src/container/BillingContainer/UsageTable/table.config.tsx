import cx from 'classnames';
import { TableColumnDef } from 'components/TanStackTableView/types';

import { UsageRow } from './types';

import styles from './UsageTable.module.scss';

const column = (
	id: keyof UsageRow,
	header: string,
	className?: string,
): TableColumnDef<UsageRow> => ({
	id,
	// The shared header titles a non-string header with the column id.
	header: (): JSX.Element => (
		<span className={cx(styles.headerText, className)} title={header}>
			{header}
		</span>
	),
	accessorKey: id,
	cell: ({ value }): JSX.Element => (
		<span className={className}>{String(value)}</span>
	),
	enableMove: false,
	enableResize: false,
	// No column takes the spare width, so they share it equally.
	width: { ignoreLastColumnFill: true },
});

export const columns: TableColumnDef<UsageRow>[] = [
	column('name', ''),
	column('dataIngested', 'Data Ingested', styles.numeric),
	column('pricePerUnit', 'Price per Unit', styles.numeric),
	column('cost', 'Cost', styles.numeric),
];
