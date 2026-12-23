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
	return (
		<div className={styles.usageTable}>
			<TanStackTable<UsageRow>
				columns={columns}
				data={isLoading ? [] : data}
				isLoading={isLoading}
				skeletonRowCount={3}
				getRowKey={getRowKey}
				getRowTestId={getRowTestId}
				disableVirtualScroll
			/>
			{!isLoading && data.length === 0 && (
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
