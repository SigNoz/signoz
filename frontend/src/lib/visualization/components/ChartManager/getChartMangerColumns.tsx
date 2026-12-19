import { TableColumnType as ColumnType } from 'antd';
import { PrecisionOption, PrecisionOptionsEnum } from 'components/Graph/types';
import type { ScaleFormat } from 'lib/uPlotV2/config/types';
import CustomCheckBox from 'lib/visualization/components/ChartManager/CustomCheckBox';

import { SeriesLabel } from 'lib/visualization/components/ChartManager/SeriesLabel';
import {
	ExtendedChartDataset,
	formatTableValueWithUnit,
	getTableColumnTitle,
} from 'lib/visualization/components/ChartManager/utils';

export interface GetChartManagerColumnsParams {
	tableDataSet: ExtendedChartDataset[];
	graphVisibilityState: boolean[];
	onToggleSeriesOnOff: (index: number) => void;
	onToggleSeriesVisibility: (index: number) => void;
	/** Unit for a row whose scale is missing from `scaleFormats`. */
	yAxisUnit?: string;
	decimalPrecision?: PrecisionOption;
	/** Unit and decimals per value scale (`UPlotConfigBuilder.getScaleFormats`); each row formats in its own. */
	scaleFormats?: Record<string, ScaleFormat>;
}

export function getChartManagerColumns({
	tableDataSet,
	graphVisibilityState,
	onToggleSeriesOnOff,
	onToggleSeriesVisibility,
	yAxisUnit,
	decimalPrecision = PrecisionOptionsEnum.TWO,
	scaleFormats,
}: GetChartManagerColumnsParams): ColumnType<ExtendedChartDataset>[] {
	const formatOf = (record: ExtendedChartDataset): ScaleFormat => {
		const format = scaleFormats?.[record.scale ?? ''];
		return format
			? {
					unit: format.unit,
					decimalPrecision: format.decimalPrecision ?? decimalPrecision,
				}
			: { unit: yAxisUnit, decimalPrecision };
	};
	// Headers carry the unit only while every row shares it.
	const rowUnits = new Set(
		tableDataSet.slice(1).map((record) => formatOf(record).unit),
	);
	const [sharedUnit] = rowUnits;
	const titleUnit = rowUnits.size === 1 ? sharedUnit : undefined;
	const renderValue = (
		value: number | undefined,
		record: ExtendedChartDataset,
	): string => {
		const format = formatOf(record);
		return formatTableValueWithUnit(
			value ?? 0,
			format.unit,
			format.decimalPrecision,
		);
	};
	return [
		{
			title: '',
			width: 50,
			dataIndex: 'index',
			key: 'index',
			render: (_: unknown, record: ExtendedChartDataset): JSX.Element => (
				<CustomCheckBox
					data={tableDataSet}
					graphVisibilityState={graphVisibilityState}
					index={record.index}
					checkBoxOnChangeHandler={(_e, idx): void => onToggleSeriesOnOff(idx)}
				/>
			),
		},
		{
			title: 'Label',
			width: 300,
			dataIndex: 'label',
			key: 'label',
			render: (label: string, record: ExtendedChartDataset): JSX.Element => (
				<SeriesLabel
					label={label ?? ''}
					labelIndex={record.index}
					onClick={onToggleSeriesVisibility}
				/>
			),
		},
		{
			title: getTableColumnTitle('Avg', titleUnit),
			width: 90,
			dataIndex: 'avg',
			key: 'avg',
			render: renderValue,
		},
		{
			title: getTableColumnTitle('Sum', titleUnit),
			width: 90,
			dataIndex: 'sum',
			key: 'sum',
			render: renderValue,
		},
		{
			title: getTableColumnTitle('Max', titleUnit),
			width: 90,
			dataIndex: 'max',
			key: 'max',
			render: renderValue,
		},
		{
			title: getTableColumnTitle('Min', titleUnit),
			width: 90,
			dataIndex: 'min',
			key: 'min',
			render: renderValue,
		},
	];
}
