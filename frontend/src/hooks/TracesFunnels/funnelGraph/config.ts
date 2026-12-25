import { DrawStyle } from 'lib/uPlotV2/config/types';
import { UPlotConfigBuilder } from 'lib/uPlotV2/config/UPlotConfigBuilder';

import { createFunnelBarsPathBuilder } from './barsPathBuilder';
import {
	AXIS_FONT,
	AXIS_LABEL_COLOR,
	BAR_COLORS,
	BORDER_COLOR,
	GRID_COLOR,
} from './constants';
import { HoveredBar, StepGraphData } from './types';
import { getYAxisSplits } from './utils';

const SERIES: { type: HoveredBar['type']; label: string }[] = [
	{ type: 'total', label: 'Success spans' },
	{ type: 'error', label: 'Error spans' },
];

export function buildFunnelGraphConfig({
	successSteps,
	errorSteps,
	totalSteps,
	isDarkMode,
	getHoveredBar,
}: StepGraphData & {
	isDarkMode: boolean;
	getHoveredBar: () => HoveredBar | null;
}): UPlotConfigBuilder {
	const builder = new UPlotConfigBuilder({ id: 'funnel-graph' });

	builder.setCursor({
		x: false,
		y: false,
		points: { show: false },
		drag: { x: false, y: false },
	});
	builder.setPadding([10, 0, 0, 2]);

	const ySplits = getYAxisSplits(
		Math.max(0, ...successSteps.map((success, i) => success + errorSteps[i])),
	);
	const yMax = ySplits[ySplits.length - 1];

	builder.addScale({
		scaleKey: 'x',
		time: false,
		auto: false,
		range: (): [number, number] => [-0.5, totalSteps - 0.5],
	});
	builder.addScale({
		scaleKey: 'y',
		time: false,
		auto: false,
		range: (): [number, number] => [0, yMax],
	});

	const axisStyle = {
		isDarkMode,
		stroke: AXIS_LABEL_COLOR,
		font: AXIS_FONT,
		border: { show: true, stroke: BORDER_COLOR, width: 1 },
	};
	builder.addAxis({
		...axisStyle,
		scaleKey: 'x',
		side: 2,
		grid: { show: false },
		ticks: { show: false },
		gap: 11,
		size: 29,
		splits: (): number[] => Array.from({ length: totalSteps }, (_, i) => i),
		values: (_, splits): string[] => splits.map((split) => String(split + 1)),
	});
	builder.addAxis({
		...axisStyle,
		scaleKey: 'y',
		side: 3,
		grid: { stroke: GRID_COLOR, width: 1 },
		ticks: { show: true, stroke: GRID_COLOR, width: 1, size: 8 },
		gap: 4,
		splits: (): number[] => ySplits,
		values: (_, splits): string[] =>
			splits.map((split) => split.toLocaleString()),
	});

	SERIES.forEach(({ type, label }) => {
		builder.addSeries({
			scaleKey: 'y',
			label,
			drawStyle: DrawStyle.Bar,
			pathBuilder: createFunnelBarsPathBuilder({ type, getHoveredBar }),
			lineColor: BAR_COLORS[type],
			lineWidth: 0,
			colorMapping: {},
			isDarkMode,
			showPoints: false,
		});
	});

	return builder;
}
