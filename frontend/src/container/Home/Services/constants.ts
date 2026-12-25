import { SelectItemKind } from '@signozhq/ui/select';
import { TableColumnDef } from 'components/TanStackTableView';
import { ServicesList } from 'types/api/metrics/getService';

const STATIC_COLUMN = {
	enableSort: false,
	enableMove: false,
	enableResize: false,
	enableRemove: false,
	canBeHidden: false,
	width: { default: '25%', min: '25%' },
};

export const getColumns = (
	isMetricData: boolean,
): TableColumnDef<ServicesList>[] => [
	{
		...STATIC_COLUMN,
		id: 'serviceName',
		header: 'APPLICATION',
		accessorKey: 'serviceName',
		cell: ({ row }): string => row.serviceName,
	},
	{
		...STATIC_COLUMN,
		id: 'p99',
		header: 'P99 LATENCY (in ms)',
		accessorKey: 'p99',
		cell: ({ row }): string =>
			isMetricData ? row.p99.toFixed(2) : (row.p99 / 1000000).toFixed(2),
	},
	{
		...STATIC_COLUMN,
		id: 'errorRate',
		header: 'ERROR RATE (% of total)',
		accessorKey: 'errorRate',
		cell: ({ row }): string => row.errorRate.toFixed(2),
	},
	{
		...STATIC_COLUMN,
		id: 'callRate',
		header: 'OPS / SEC',
		accessorKey: 'callRate',
		cell: ({ row }): string => row.callRate.toFixed(2),
	},
];

export enum TimeIntervalsEnum {
	LAST_5_MINUTES = 60 * 5 * 1000, // 300000
	LAST_15_MINUTES = 60 * 15 * 1000, // 900000
	LAST_30_MINUTES = 60 * 30 * 1000, // 1800000
	LAST_1_HOUR = 60 * 60 * 1000, // 3600000
	LAST_6_HOURS = 60 * 60 * 6 * 1000, // 21600000
	LAST_1_DAY = 60 * 60 * 24 * 1000, // 86400000
	LAST_3_DAYS = 60 * 60 * 24 * 3 * 1000, // 259200000
	LAST_7_DAYS = 60 * 60 * 24 * 7 * 1000, // 604800000
	LAST_30_DAYS = 60 * 60 * 24 * 30 * 1000, // 2592000000
}

export const TIME_PICKER_OPTIONS = [
	{
		value: TimeIntervalsEnum.LAST_5_MINUTES,
		label: 'Last 5 minutes',
	},
	{
		value: TimeIntervalsEnum.LAST_15_MINUTES,
		label: 'Last 15 minutes',
	},
	{
		value: TimeIntervalsEnum.LAST_30_MINUTES,
		label: 'Last 30 minutes',
	},
	{
		value: TimeIntervalsEnum.LAST_1_HOUR,
		label: 'Last 1 hour',
	},
	{
		value: TimeIntervalsEnum.LAST_6_HOURS,
		label: 'Last 6 hours',
	},
	{
		value: TimeIntervalsEnum.LAST_1_DAY,
		label: 'Last 1 day',
	},
	{
		value: TimeIntervalsEnum.LAST_3_DAYS,
		label: 'Last 3 days',
	},
	{
		value: TimeIntervalsEnum.LAST_7_DAYS,
		label: 'Last 1 week',
	},
	{
		value: TimeIntervalsEnum.LAST_30_DAYS,
		label: 'Last 1 month',
	},
];

export const TIME_PICKER_ITEMS = TIME_PICKER_OPTIONS.map(
	({ value, label }) => ({
		type: SelectItemKind.Item,
		value: String(value),
		label,
	}),
);
