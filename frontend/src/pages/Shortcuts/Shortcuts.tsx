import { useCallback } from 'react';
import { Typography } from '@signozhq/ui/typography';
import TanStackTable from 'components/TanStackTableView';

import { shortcutColumns } from './table.config';
import { ALL_SHORTCUTS, generateTableData, type ShortcutRow } from './utils';

import styles from './Shortcuts.module.scss';

function Shortcuts(): JSX.Element {
	const getRowKey = useCallback((row: ShortcutRow): string => row.key, []);

	function getShortcutTable(shortcutSection: string): JSX.Element {
		const tableData = generateTableData(shortcutSection);

		return (
			<section
				key={shortcutSection}
				className={styles.section}
				data-testid={`shortcut-section-${shortcutSection}`}
			>
				<Typography
					variant="label"
					size="large"
					weight="bold"
					color="inherit"
					as="span"
					textOverflow="wrap"
				>
					{shortcutSection}
				</Typography>
				<TanStackTable<ShortcutRow>
					columns={shortcutColumns}
					data={tableData}
					getRowKey={getRowKey}
					disableVirtualScroll
					plainTextCellLineClamp={3}
					className={styles.table}
				/>
			</section>
		);
	}

	return (
		<div className={styles.page} data-testid="keyboard-shortcuts-page">
			{Object.keys(ALL_SHORTCUTS).map((shortcutSection) =>
				getShortcutTable(shortcutSection),
			)}
		</div>
	);
}

export default Shortcuts;
