import { createTestPlot } from 'lib/uPlotV2/__tests__/fixtures/testPlot';
import { prepareScatterChartData } from 'lib/visualization/charts/Scatter/utils';

import {
	buildChannelRows,
	buildScatterTooltip,
	resolveHoveredPoint,
	ScatterHoveredPoint,
} from '../buildScatterTooltip';

jest.mock('lib/visualization/format/yAxisConfig', () => ({
	getToolTipValue: jest.fn((value: number | string, unit?: string) =>
		`${value} ${unit ?? ''}`.trim(),
	),
}));

const plot = createTestPlot({
	data: prepareScatterChartData([
		{
			label: 'cart',
			xs: [10, 20],
			ys: [100, 200],
			sizes: [5, null],
		},
		{ label: 'checkout', xs: [30], ys: [300] },
	]),
	series: [
		{},
		{ label: 'cart', stroke: '#ff0000' },
		{ label: 'checkout', stroke: (): string => '#00ff00' },
	],
});

describe('resolveHoveredPoint', () => {
	it('reads the hit series at its data index', () => {
		expect(
			resolveHoveredPoint(plot, { seriesIndex: 1, dataIndex: 1 }),
		).toStrictEqual({
			seriesIndex: 1,
			dataIndex: 1,
			label: 'cart',
			color: '#ff0000',
			x: 20,
			y: 200,
			size: null,
		});
	});

	it('carries the size column when present and resolves function strokes', () => {
		expect(
			resolveHoveredPoint(plot, { seriesIndex: 1, dataIndex: 0 })?.size,
		).toBe(5);
		expect(
			resolveHoveredPoint(plot, { seriesIndex: 2, dataIndex: 0 }),
		).toMatchObject({
			label: 'checkout',
			color: '#00ff00',
			size: null,
		});
	});

	it('is null for a series or index the plot does not have', () => {
		expect(
			resolveHoveredPoint(plot, { seriesIndex: 0, dataIndex: 0 }),
		).toBeNull();
		expect(
			resolveHoveredPoint(plot, { seriesIndex: 1, dataIndex: 5 }),
		).toBeNull();
	});
});

describe('buildChannelRows', () => {
	const point: ScatterHoveredPoint = {
		seriesIndex: 1,
		dataIndex: 0,
		label: 'cart',
		color: '#f00',
		x: 12,
		y: 340,
		size: 7,
	};

	it('formats x and y with their own units', () => {
		const rows = buildChannelRows(point, {
			x: { label: 'Throughput', unit: 'reqps' },
			y: { label: 'p99', unit: 'ms' },
		});

		expect(rows).toStrictEqual([
			{ id: 'x', label: 'Throughput', value: '12 reqps' },
			{ id: 'y', label: 'p99', value: '340 ms' },
		]);
	});

	it('adds the size row only when the channel is mapped and the point has one', () => {
		const channels = {
			x: { label: 'x' },
			y: { label: 'y' },
			size: { label: 'Errors' },
		};

		expect(buildChannelRows(point, channels)).toHaveLength(3);
		expect(buildChannelRows({ ...point, size: null }, channels)).toHaveLength(2);
	});

	it('leaves out a size row that repeats the x row', () => {
		const rows = buildChannelRows(
			{ ...point, size: point.x },
			{
				x: { label: 'A.count()' },
				y: { label: 'p99' },
				size: { label: 'A.count()' },
			},
		);

		expect(rows.map((row) => row.label)).toStrictEqual(['A.count()', 'p99']);
	});
});

describe('buildScatterTooltip', () => {
	it('titles the card with the series, lists the channels, then the muted group values', () => {
		const model = buildScatterTooltip({
			uPlotInstance: plot,
			point: { seriesIndex: 1, dataIndex: 1 },
			channels: { x: { label: 'x' }, y: { label: 'y' } },
			resolvePointGroupValues: () => [{ key: 'service.name', value: 'cart' }],
			hint: 'Click to drilldown',
		});

		expect(model?.header).toStrictEqual({ title: 'cart', color: '#ff0000' });
		expect(model?.sections[0].rows.map((row) => row.value)).toStrictEqual([
			'20',
			'200',
		]);
		expect(model?.sections[1].rows).toStrictEqual([
			{
				id: 'label-service.name',
				label: 'service.name',
				value: 'cart',
				muted: true,
			},
		]);
		expect(model?.footer?.hint).toBe('Click to drilldown');
		expect(
			buildScatterTooltip({
				uPlotInstance: plot,
				point: { seriesIndex: 3, dataIndex: 0 },
				channels: { x: { label: 'x' }, y: { label: 'y' } },
			}),
		).toBeNull();
	});
});
