import { Skeleton } from '@signozhq/ui/skeleton';

import styles from './BillingUsageTable.module.scss';

const COLUMNS = ['', 'Data Ingested', 'Price per Unit', 'Cost'];

const SKELETON_ROWS = ['logs', 'traces', 'metrics'];

export interface BillingUsageRow {
	key: string;
	name: string;
	unit: string;
	dataIngested: string;
	pricePerUnit: string;
	cost: string;
}

interface BillingUsageTableProps {
	rows: BillingUsageRow[];
	isLoading: boolean;
}

function BillingUsageTable({
	rows,
	isLoading,
}: BillingUsageTableProps): JSX.Element {
	return (
		<table className={styles.table} aria-busy={isLoading}>
			<thead>
				<tr>
					{COLUMNS.map((title) => (
						<th key={title} scope="col" aria-label={title ? undefined : 'Signal'}>
							{title}
						</th>
					))}
				</tr>
			</thead>
			<tbody>
				{isLoading &&
					SKELETON_ROWS.map((row) => (
						<tr key={row}>
							{COLUMNS.map((title) => (
								<td key={title}>
									<Skeleton.Input size="md" active />
								</td>
							))}
						</tr>
					))}
				{!isLoading &&
					rows.map((row) => (
						<tr key={row.key} data-testid={`billing-usage-row-${row.key}`}>
							<td>{row.name}</td>
							<td>{row.dataIngested}</td>
							<td>{row.pricePerUnit}</td>
							<td>{row.cost}</td>
						</tr>
					))}
				{!isLoading && rows.length === 0 && (
					<tr>
						<td className={styles.empty} colSpan={COLUMNS.length}>
							No data
						</td>
					</tr>
				)}
			</tbody>
		</table>
	);
}

export default BillingUsageTable;
