import { useCallback } from 'react';
import { Typography } from '@signozhq/ui/typography';
import TanStackTable from 'components/TanStackTableView';

import { columns } from './table.config';
import { UsageRow } from './types';
import { getRowKey, getRowTestId } from './utils';

import styles from './UsageTable.module.scss';

interface UsageTableProps {
	data: UsageRow[];
	isLoading: boolean;
}

export default function UsageTable({
	data,
	isLoading,
}: UsageTableProps): JSX.Element {
	const isEmpty = !isLoading && data.length === 0;
	const getRowClassName = useCallback((): string => styles.row, []);

	return (
		<div className={styles.usageTable}>
			<TanStackTable<UsageRow>
				// TanStackTable keeps the last rows when given none; remounting drops them.
				key={isEmpty ? 'usage-table-without-rows' : 'usage-table-with-rows'}
				columns={columns}
				data={isLoading ? [] : data}
				isLoading={isLoading}
				skeletonRowCount={3}
				getRowKey={getRowKey}
				getRowTestId={getRowTestId}
				getRowClassName={getRowClassName}
				enableAlternatingRowColors
				disableVirtualScroll
			/>
			{isEmpty && (
				<div className={styles.empty} data-testid="billing-usage-empty">
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="secondary"
						as="span"
						textOverflow="wrap"
					>
						No data
					</Typography>
				</div>
			)}
		</div>
	);
}
