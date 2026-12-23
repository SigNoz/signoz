import { Color } from '@signozhq/design-tokens';
import { Tooltip } from '@signozhq/ui/tooltip';
import {
	MetricsexplorertypesStatDTO,
	MetricsexplorertypesTreemapEntryDTO,
	MetricsexplorertypesTreemapModeDTO,
} from 'api/generated/services/sigNoz.schemas';
import { Filter } from 'api/v5/v5';
import type { TableColumnDef } from 'components/TanStackTableView';
import { getUniversalNameFromMetricUnit } from 'components/YAxisUnitSelector/utils';

import MetricNameSearch from './MetricNameSearch';
import MetricTypeViewRenderer from './MetricTypeViewRenderer';
import { MetricsListItemRowData, TreemapTile } from './types';

const STATIC_COLUMN: Pick<
	TableColumnDef<MetricsListItemRowData>,
	'enableMove' | 'enableResize' | 'enableRemove' | 'canBeHidden' | 'enableSort'
> = {
	enableMove: false,
	enableResize: false,
	enableRemove: false,
	canBeHidden: false,
	enableSort: false,
};

export const getMetricsTableColumns = (
	queryFilterExpression: Filter,
	onFilterChange: (expression: string) => void,
): TableColumnDef<MetricsListItemRowData>[] => [
	{
		...STATIC_COLUMN,
		id: 'metric_name',
		header: (): React.ReactNode => (
			<div className="metric-name-column-header">
				<span className="metric-name-column-header-text">METRIC</span>
				<MetricNameSearch
					queryFilterExpression={queryFilterExpression}
					onFilterChange={onFilterChange}
				/>
			</div>
		),
		width: { default: '28%', min: '28%' },
		cell: ({ row }): React.ReactNode => (
			<div className="metric-name-column-value">{row.metric_name}</div>
		),
	},
	{
		...STATIC_COLUMN,
		id: 'description',
		header: 'DESCRIPTION',
		width: { default: '28%', min: '28%' },
		cell: ({ row }): React.ReactNode => (
			<div className="metric-description-column-value">{row.description}</div>
		),
	},
	{
		...STATIC_COLUMN,
		id: 'metric_type',
		header: (): React.ReactNode => (
			<div className="metric-type-column-header">
				<span className="metric-type-column-header-text">TYPE</span>
				{/* <MetricTypeSearch
					queryFilters={queryFilters}
					onFilterChange={onFilterChange}
				/> */}
			</div>
		),
		width: { default: '11%', min: '11%' },
		cell: ({ row }): React.ReactNode => row.metric_type,
	},
	{
		...STATIC_COLUMN,
		id: 'unit',
		header: 'UNIT',
		width: { default: '11%', min: '11%' },
		cell: ({ row }): React.ReactNode => row.unit,
	},
	{
		...STATIC_COLUMN,
		id: MetricsexplorertypesTreemapModeDTO.samples,
		header: 'SAMPLES',
		width: { default: '11%', min: '11%' },
		enableSort: true,
		cell: ({ row }): React.ReactNode => row.samples,
	},
	{
		...STATIC_COLUMN,
		id: MetricsexplorertypesTreemapModeDTO.timeseries,
		header: 'TIME SERIES',
		width: { default: '11%', min: '11%', ignoreLastColumnFill: true },
		enableSort: true,
		cell: ({ row }): React.ReactNode => row.timeseries,
	},
];

function ValidateRowValueWrapper({
	value,
	children,
}: {
	value: string | number | null;
	children: React.ReactNode;
}): JSX.Element {
	if (!value) {
		return <div>-</div>;
	}
	return <div>{children}</div>;
}

export const formatNumberIntoHumanReadableFormat = (
	num: number,
	addPlusSign = true,
): string => {
	if (!num) {
		return '-';
	}
	function format(num: number, divisor: number, suffix: string): string {
		const value = num / divisor;
		return value % 1 === 0
			? `${value}${suffix}${addPlusSign ? '+' : ''}`
			: `${value.toFixed(1).replace(/\.0$/, '')}${suffix}${
					addPlusSign ? '+' : ''
				}`;
	}

	if (num >= 1_000_000_000) {
		return format(num, 1_000_000_000, 'B');
	}
	if (num >= 1_000_000) {
		return format(num, 1_000_000, 'M');
	}
	if (num >= 1_000) {
		return format(num, 1_000, 'K');
	}
	return num.toString();
};

export const formatDataForMetricsTable = (
	data: MetricsexplorertypesStatDTO[],
): MetricsListItemRowData[] =>
	data.map((metric) => ({
		key: metric.metricName,
		metric_name: (
			<ValidateRowValueWrapper value={metric.metricName}>
				<Tooltip title={metric.metricName}>
					<span>{metric.metricName}</span>
				</Tooltip>
			</ValidateRowValueWrapper>
		),
		description: (
			<ValidateRowValueWrapper value={metric.description}>
				<Tooltip title={metric.description}>
					<span className="description-tooltip">{metric.description}</span>
				</Tooltip>
			</ValidateRowValueWrapper>
		),
		metric_type: <MetricTypeViewRenderer type={metric.type} />,
		unit: (
			<ValidateRowValueWrapper value={getUniversalNameFromMetricUnit(metric.unit)}>
				{getUniversalNameFromMetricUnit(metric.unit)}
			</ValidateRowValueWrapper>
		),
		[MetricsexplorertypesTreemapModeDTO.samples]: (
			<ValidateRowValueWrapper
				value={metric[MetricsexplorertypesTreemapModeDTO.samples]}
			>
				<Tooltip
					title={metric[MetricsexplorertypesTreemapModeDTO.samples].toLocaleString()}
				>
					<span>
						{formatNumberIntoHumanReadableFormat(
							metric[MetricsexplorertypesTreemapModeDTO.samples],
						)}
					</span>
				</Tooltip>
			</ValidateRowValueWrapper>
		),
		[MetricsexplorertypesTreemapModeDTO.timeseries]: (
			<ValidateRowValueWrapper
				value={metric[MetricsexplorertypesTreemapModeDTO.timeseries]}
			>
				<Tooltip
					title={metric[
						MetricsexplorertypesTreemapModeDTO.timeseries
					].toLocaleString()}
				>
					<span>
						{formatNumberIntoHumanReadableFormat(
							metric[MetricsexplorertypesTreemapModeDTO.timeseries],
						)}
					</span>
				</Tooltip>
			</ValidateRowValueWrapper>
		),
	}));

export const transformTreemapData = (
	data: MetricsexplorertypesTreemapEntryDTO[],
	viewType: MetricsexplorertypesTreemapModeDTO,
): TreemapTile[] => {
	const totalSize = data.reduce(
		(acc: number, item: MetricsexplorertypesTreemapEntryDTO) =>
			acc + item.percentage,
		0,
	);

	const children = data.map((item) => ({
		id: item.metricName,
		size: totalSize > 0 ? Number((item.percentage / totalSize).toFixed(2)) : 0,
		displayValue: Number(item.percentage).toFixed(2),
		parent: viewType,
	}));

	return [
		{
			id: viewType,
			size: 0,
			parent: null,
			displayValue: null,
		},
		...children,
	];
};

const getTreemapTileBackgroundColor = (node: TreemapTile): string => {
	const size = node.size * 10;
	if (size > 0.8) {
		return Color.BG_AMBER_600;
	}
	if (size > 0.6) {
		return Color.BG_AMBER_500;
	}
	if (size > 0.4) {
		return Color.BG_AMBER_400;
	}
	if (size > 0.2) {
		return Color.BG_AMBER_300;
	}
	if (size > 0.1) {
		return Color.BG_AMBER_200;
	}
	return Color.BG_AMBER_100;
};

export const getTreemapTileStyle = (
	node: TreemapTile,
): React.CSSProperties => ({
	overflow: 'visible',
	cursor: 'pointer',
	backgroundColor: getTreemapTileBackgroundColor(node),
	borderRadius: 4,
});

export const getTreemapTileTextStyle = (): React.CSSProperties => ({
	width: '100%',
	height: '100%',
	display: 'flex',
	alignItems: 'center',
	justifyContent: 'center',
	fontSize: '12px',
	fontWeight: 'bold',
	color: Color.TEXT_SLATE_400,
	textAlign: 'center',
	padding: '4px',
});

export const convertNanoToMilliseconds = (time: number): number =>
	Math.floor(time / 1000000);
