import type { ResizeTableColumn } from 'components/ResizeTable';
import { ServicesList } from 'types/api/metrics/getService';

import { ColumnKey, ColumnTitle, ColumnWidth } from './ColumnContants';

export const baseColumnOptions: ResizeTableColumn<ServicesList>[] = [
	{
		title: ColumnTitle[ColumnKey.Application],
		dataIndex: ColumnKey.Application,
		width: ColumnWidth.Application,
		key: ColumnKey.Application,
	},
	{
		dataIndex: ColumnKey.P99,
		key: ColumnKey.P99,
		width: ColumnWidth.P99,
	},
	{
		title: ColumnTitle[ColumnKey.ErrorRate],
		dataIndex: ColumnKey.ErrorRate,
		key: ColumnKey.ErrorRate,
		width: 150,
	},
	{
		title: ColumnTitle[ColumnKey.Operations],
		dataIndex: ColumnKey.Operations,
		key: ColumnKey.Operations,
		width: ColumnWidth.Operations,
	},
];
