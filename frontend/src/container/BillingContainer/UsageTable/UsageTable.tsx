import React from 'react';
import { Table } from 'antd';

import { columns, skeletonColumns, skeletonRows } from './columns';
import { UsageRow } from './types';

import styles from '../BillingContainer.module.scss';

interface UsageTableProps {
	data: UsageRow[];
	isLoading: boolean;
}

export default function UsageTable({
	data,
	isLoading,
}: UsageTableProps): JSX.Element {
	return (
		<div className={styles.billingDetails}>
			{isLoading ? (
				<Table
					dataSource={skeletonRows}
					pagination={false}
					columns={skeletonColumns}
					// Skeletons have an intrinsic width that stretches an auto layout.
					tableLayout="fixed"
				/>
			) : (
				<Table
					columns={columns}
					dataSource={data}
					pagination={false}
					bordered={false}
					onRow={(
						record,
					): React.HTMLAttributes<HTMLElement> & { 'data-testid': string } => ({
						'data-testid': `billing-usage-row-${record.key}`,
					})}
					components={{
						header: {
							cell: ({
								style,
								...props
							}: React.ThHTMLAttributes<HTMLTableCellElement>): JSX.Element => {
								const { background: _, boxShadow: __, ...safeStyle } = style ?? {};
								return (
									<th
										{...props}
										style={safeStyle}
										className={`${props.className ?? ''} ${styles.billingDetailsHeaderCell}`}
									/>
								);
							},
						},
					}}
				/>
			)}
		</div>
	);
}
