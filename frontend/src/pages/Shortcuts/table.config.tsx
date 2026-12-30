import TanStackTable, {
	type TableColumnDef,
} from 'components/TanStackTableView';

import type { ShortcutRow } from './utils';

import styles from './Shortcuts.module.scss';

const STATIC_COLUMN: Pick<
	TableColumnDef<ShortcutRow>,
	'enableMove' | 'enableResize' | 'enableRemove' | 'canBeHidden'
> = {
	enableMove: false,
	enableResize: false,
	enableRemove: false,
	canBeHidden: false,
};

export const shortcutColumns: TableColumnDef<ShortcutRow>[] = [
	{
		...STATIC_COLUMN,
		id: 'shortcutKey',
		header: () => <span className={styles.headerLabel}>Keyboard Shortcut</span>,
		accessorKey: 'shortcutKey',
		width: { default: '30%', min: '30%' },
		cell: ({ row }): JSX.Element => (
			<TanStackTable.Text className={styles.shortcutKey}>
				{row.shortcutKey}
			</TanStackTable.Text>
		),
	},
	{
		...STATIC_COLUMN,
		id: 'shortcutDescription',
		header: () => <span className={styles.headerLabel}>Description</span>,
		accessorKey: 'shortcutDescription',
		width: { default: '70%', min: '70%', ignoreLastColumnFill: true },
		cell: ({ row }): JSX.Element => (
			<TanStackTable.Text>{row.shortcutDescription}</TanStackTable.Text>
		),
	},
];
