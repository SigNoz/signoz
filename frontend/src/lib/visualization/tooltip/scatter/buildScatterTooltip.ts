import { PrecisionOption } from 'components/Graph/types';
import { getToolTipValue } from 'components/Graph/yAxisConfig';
import type {
	ScatterChannel,
	ScatterChannels,
	ScatterPointLabel,
	ScatterSeriesData,
} from 'lib/uPlotV2/plugins/ScatterPlugin/types';
import type uPlot from 'uplot';

import type { TooltipModel, TooltipRow } from '../types';
import { resolveSeriesColor } from '../seriesRows';

export interface ScatterHoveredPoint {
	seriesIndex: number;
	dataIndex: number;
	label: string;
	color: string;
	x: number;
	y: number;
	size: number | null;
}

export function resolveHoveredPoint(
	uPlotInstance: uPlot,
	seriesIndex: number | null,
	dataIndexes: Array<number | null>,
): ScatterHoveredPoint | null {
	if (seriesIndex == null || seriesIndex < 1) {
		return null;
	}
	const dataIndex = dataIndexes[seriesIndex];
	const series = uPlotInstance.series[seriesIndex];
	const columns = uPlotInstance.data[seriesIndex] as unknown as
		| ScatterSeriesData
		| undefined;
	if (dataIndex == null || !series || !columns) {
		return null;
	}
	const x = columns[0][dataIndex];
	const y = columns[1][dataIndex];
	if (x == null || y == null) {
		return null;
	}
	return {
		seriesIndex,
		dataIndex,
		label: String(series.label ?? ''),
		color: resolveSeriesColor(series.stroke, uPlotInstance, seriesIndex),
		x,
		y,
		size: columns[2]?.[dataIndex] ?? null,
	};
}

function formatChannel(
	value: number,
	channel: ScatterChannel,
	decimalPrecision?: PrecisionOption,
): string {
	return getToolTipValue(value, channel.unit, decimalPrecision);
}

/** The point's x, y and size, each in its channel's unit. */
export function buildChannelRows(
	point: ScatterHoveredPoint,
	channels: ScatterChannels,
	decimalPrecision?: PrecisionOption,
): TooltipRow[] {
	const rows: TooltipRow[] = [
		{
			id: 'x',
			label: channels.x.label,
			value: formatChannel(point.x, channels.x, decimalPrecision),
		},
		{
			id: 'y',
			label: channels.y.label,
			value: formatChannel(point.y, channels.y, decimalPrecision),
		},
	];
	if (channels.size && point.size != null) {
		const sizeRow: TooltipRow = {
			id: 'size',
			label: channels.size.label,
			value: formatChannel(point.size, channels.size, decimalPrecision),
		};
		// Size bound to the X or Y column would only repeat that row.
		if (
			!rows.some(
				(row) => row.label === sizeRow.label && row.value === sizeRow.value,
			)
		) {
			rows.push(sizeRow);
		}
	}
	return rows;
}

export interface ScatterTooltipArgs {
	uPlotInstance: uPlot;
	seriesIndex: number | null;
	dataIndexes: Array<number | null>;
	channels: ScatterChannels;
	/** The group values behind a point, e.g. `service.name` → `cart`. */
	resolvePointGroupValues?: (
		seriesIndex: number,
		dataIndex: number,
	) => ScatterPointLabel[];
	decimalPrecision?: PrecisionOption;
	hint?: string;
}

/** A point's card: its series as the title, its channels, then what names it. */
export function buildScatterTooltip({
	uPlotInstance,
	seriesIndex,
	dataIndexes,
	channels,
	resolvePointGroupValues,
	decimalPrecision,
	hint,
}: ScatterTooltipArgs): TooltipModel | null {
	const point = resolveHoveredPoint(uPlotInstance, seriesIndex, dataIndexes);
	if (!point) {
		return null;
	}
	const labels =
		resolvePointGroupValues?.(point.seriesIndex, point.dataIndex) ?? [];
	return {
		header: { title: point.label, color: point.color },
		sections: [
			{
				id: 'channels',
				rows: buildChannelRows(point, channels, decimalPrecision),
			},
			{
				id: 'labels',
				rows: labels.map((label) => ({
					id: `label-${label.key}`,
					label: label.key,
					value: label.value,
					muted: true,
				})),
			},
		],
		footer: hint ? { hint } : undefined,
	};
}
