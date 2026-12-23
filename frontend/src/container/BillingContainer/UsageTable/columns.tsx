import { Skeleton } from '@signozhq/ui/skeleton';
import { TableColumnsType as ColumnsType } from 'antd';

import { UsageRow } from './types';

import styles from '../BillingContainer.module.scss';

const renderSkeletonInput = (): JSX.Element => (
	<div className={styles.tableSkeletonCell}>
		<Skeleton.Input size="lg" />
	</div>
);

export const columns: ColumnsType<UsageRow> = [
	{
		title: '',
		dataIndex: 'name',
		key: 'name',
		render: (text): JSX.Element => <div>{text}</div>,
	},
	{
		title: 'Data Ingested',
		dataIndex: 'dataIngested',
		key: 'dataIngested',
		align: 'right',
	},
	{
		title: 'Price per Unit',
		dataIndex: 'pricePerUnit',
		key: 'pricePerUnit',
		align: 'right',
	},
	{
		title: 'Cost',
		dataIndex: 'cost',
		key: 'cost',
		align: 'right',
	},
];

export const skeletonColumns: ColumnsType<UsageRow> = [
	{
		title: '',
		dataIndex: 'name',
		key: 'name',
		render: renderSkeletonInput,
	},
	{
		title: 'Unit',
		dataIndex: 'unit',
		key: 'unit',
		render: renderSkeletonInput,
	},
	{
		title: 'Data Ingested',
		dataIndex: 'dataIngested',
		key: 'dataIngested',
		render: renderSkeletonInput,
	},
	{
		title: 'Price per Unit',
		dataIndex: 'pricePerUnit',
		key: 'pricePerUnit',
		render: renderSkeletonInput,
	},
	{
		title: 'Cost',
		dataIndex: 'cost',
		key: 'cost',
		render: renderSkeletonInput,
	},
];

export const skeletonRows: UsageRow[] = ['Logs', 'Traces', 'Metrics'].map(
	(name, index) => ({
		key: String(index + 1),
		name,
		unit: '',
		dataIngested: '',
		pricePerUnit: '',
		cost: '',
	}),
);
