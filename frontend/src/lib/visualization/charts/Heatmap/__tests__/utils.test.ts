import { resolveHeatmapYAxis } from 'lib/uPlotV2/plugins/HeatmapPlugin/geometry';
import { DEFAULT_COLOR_RAMP_OPTIONS } from 'lib/visualization/colorRamp/colorScale';
import {
	HeatmapAxisScale,
	HeatmapGrid,
	HeatmapSeries,
} from 'lib/uPlotV2/plugins/HeatmapPlugin/types';
import type uPlot from 'uplot';

import { PrecisionOptionsEnum } from 'components/Graph/types';

import {
	buildHeatmapConfig,
	hasMissingCells,
	prepareHeatmapChartData,
	resolveBoundaryPrecision,
	resolveGroupOrder,
	resolveBoxSelection,
} from '../utils';

const GRID: HeatmapGrid = {
	bounds: [128, 256, 1024],
	timestamps: [1000, 1060, 1120],
	step: 60,
	counts: [
		[1, 2, 3],
		[4, null, 6],
		[7, 8, 9],
		[0, 0, 0],
	],
};

const Y_AXIS = resolveHeatmapYAxis(GRID.bounds, HeatmapAxisScale.Log);

/** Tall enough that no tick needs thinning. */
const TALL_PLOT = { bbox: { height: 1000 } } as uPlot;

function readSplits(
	config: ReturnType<typeof buildHeatmapConfig>,
	plot: uPlot,
): number[] {
	const [, yAxisConfig] = config.getConfig().axes ?? [];
	return (yAxisConfig.splits as (self: uPlot) => number[])(plot);
}

function readLabels(
	config: ReturnType<typeof buildHeatmapConfig>,
	splits: number[],
): string[] {
	const [, yAxisConfig] = config.getConfig().axes ?? [];
	return (yAxisConfig.values as (u: uPlot, splits: number[]) => string[])(
		{} as uPlot,
		splits,
	);
}

function readRange(scale?: uPlot.Scale): [number, number] {
	const range = scale?.range as (
		u: uPlot,
		min: number,
		max: number,
	) => [number, number];
	return range({} as uPlot, 0, 0);
}

function buildConfig(
	overrides: Partial<Parameters<typeof buildHeatmapConfig>[0]> = {},
): ReturnType<typeof buildHeatmapConfig> {
	return buildHeatmapConfig({
		id: 'panel-1',
		grid: GRID,
		yAxis: Y_AXIS,
		colors: DEFAULT_COLOR_RAMP_OPTIONS,
		isDarkMode: true,
		seriesColor: '#4e74f8',
		...overrides,
	});
}

/** Two decimals round every one of these to `0.06 ms` or `0.07 ms`. */
const CLOSE_BOUNDS = [
	0.05731275270029195, 0.059850205043660856, 0.0625, 0.06526711140171336,
	0.0681567332915786,
];

describe('resolveBoundaryPrecision', () => {
	it('raises the precision until every boundary prints differently', () => {
		expect(
			resolveBoundaryPrecision({
				yAxis: resolveHeatmapYAxis(CLOSE_BOUNDS, HeatmapAxisScale.Log),
				yAxisUnit: 'ms',
				decimalPrecision: 2,
			}),
		).toBe(3);
	});

	it('leaves the panel"s precision alone where the boundaries already separate', () => {
		expect(
			resolveBoundaryPrecision({
				yAxis: Y_AXIS,
				yAxisUnit: 'ms',
				decimalPrecision: 2,
			}),
		).toBe(2);
	});

	it('never drops below the panel"s precision', () => {
		expect(
			resolveBoundaryPrecision({
				yAxis: Y_AXIS,
				yAxisUnit: 'ms',
				decimalPrecision: 4,
			}),
		).toBe(4);
	});

	it('stops at the most precise the panel can express', () => {
		expect(
			resolveBoundaryPrecision({
				yAxis: resolveHeatmapYAxis(
					[0.062501, 0.062502, 0.062503],
					HeatmapAxisScale.Log,
				),
				yAxisUnit: 'ms',
				decimalPrecision: 2,
			}),
		).toBe(4);
	});

	it('leaves full precision as it is, having nothing above it to reach for', () => {
		expect(
			resolveBoundaryPrecision({
				yAxis: resolveHeatmapYAxis(CLOSE_BOUNDS, HeatmapAxisScale.Log),
				yAxisUnit: 'ms',
				decimalPrecision: PrecisionOptionsEnum.FULL,
			}),
		).toBe(PrecisionOptionsEnum.FULL);
	});
});

describe('prepareHeatmapChartData', () => {
	it('puts timestamps first and one series per bucket row', () => {
		const data = prepareHeatmapChartData(GRID, Y_AXIS.rows.length);

		expect(data).toHaveLength(Y_AXIS.rows.length + 1);
		expect(data[0]).toStrictEqual(GRID.timestamps);
		expect(data[1]).toStrictEqual([1, 2, 3]);
	});

	it('preserves null cells rather than zeroing them', () => {
		const data = prepareHeatmapChartData(GRID, Y_AXIS.rows.length);

		expect(data[2]).toStrictEqual([4, null, 6]);
	});

	it('pads short rows so every uPlot data array is the same length', () => {
		const data = prepareHeatmapChartData(
			{ ...GRID, counts: [[1]] },
			Y_AXIS.rows.length,
		);

		expect(data[1]).toStrictEqual([1, null, null]);
	});

	it('pads missing rows up to the resolved row count', () => {
		const data = prepareHeatmapChartData({ ...GRID, counts: [] }, 2);

		expect(data).toHaveLength(3);
		expect(data[2]).toStrictEqual([null, null, null]);
	});
});

describe('buildHeatmapConfig', () => {
	it('registers one series per bucket row, plus uPlot"s timestamp series', () => {
		const config = buildHeatmapConfig({
			id: 'panel-1',
			grid: GRID,
			yAxis: Y_AXIS,
			colors: DEFAULT_COLOR_RAMP_OPTIONS,
			isDarkMode: true,
			seriesColor: '#4e74f8',
		}).getConfig();

		expect(config.series).toHaveLength(Y_AXIS.rows.length + 1);
	});

	it('draws no paths or points per series — the renderer paints the cells', () => {
		const [, firstRow] = buildConfig().getConfig().series ?? [];

		expect((firstRow as uPlot.Series).paths?.({} as uPlot, 1, 0, 1)).toBeNull();
		expect((firstRow as uPlot.Series).points?.show).toBe(false);
	});

	it('labels series by bucket range, including the open-ended rows', () => {
		const labels = (buildConfig().getConfig().series ?? [])
			.slice(1)
			.map((series) => series.label);

		expect(labels[0]).toContain('≤');
		expect(labels[labels.length - 1]).toContain('>');
	});

	it('spans the x scale to the end of the last column, not its start', () => {
		const { x } = buildConfig().getConfig().scales ?? {};

		expect(readRange(x)).toStrictEqual([1000, 1180]);
	});

	it('prefers the query window over the grid extent', () => {
		const { x } =
			buildConfig({ minTimeScale: 900, maxTimeScale: 1500 }).getConfig().scales ??
			{};

		expect(readRange(x)).toStrictEqual([900, 1500]);
	});

	it('pins the y scale to the bucket axis instead of auto-ranging on counts', () => {
		const { y } = buildConfig().getConfig().scales ?? {};

		expect(y?.auto).toBe(false);
		expect(readRange(y)).toStrictEqual([Y_AXIS.min, Y_AXIS.max]);
	});

	it('puts a y tick on every bucket boundary plus the overflow row"s upper edge', () => {
		const splits = readSplits(buildConfig(), TALL_PLOT);

		expect(splits).toStrictEqual([...Y_AXIS.splits, Y_AXIS.overflowSplit]);
	});

	it('labels the overflow edge as infinite and the rest by bucket value', () => {
		const config = buildConfig();
		const labels = readLabels(config, readSplits(config, TALL_PLOT));

		expect(labels[0]).toBe('128');
		expect(labels[labels.length - 1]).toBe('∞');
	});

	it('thins the tick set when the panel is too short to label every boundary', () => {
		const config = buildConfig();
		const splits = readSplits(config, { bbox: { height: 40 } } as uPlot);

		expect(splits.length).toBeLessThan(Y_AXIS.splits.length + 1);
		// The infinite edge is the one label that must never be dropped.
		expect(readLabels(config, splits).at(-1)).toBe('∞');
	});

	it('disables uPlot cursor focus and points, which cannot read a colour axis', () => {
		const config = buildConfig().getConfig();

		expect(config.cursor?.focus?.prox).toBe(-1);
		expect(config.cursor?.points?.show).toBe(false);
	});

	it('keeps focus alpha at 1 so focusing a row does not force a full redraw', () => {
		expect(buildConfig().getConfig().focus?.alpha).toBe(1);
	});

	it('registers the renderer hooks', () => {
		const { hooks } = buildConfig().getConfig();

		expect(hooks?.init).toHaveLength(1);
		expect(hooks?.draw).toHaveLength(1);
		expect(hooks?.setCursor).toHaveLength(1);
		expect(hooks?.destroy).toHaveLength(1);
	});

	it('keeps the time-range drag without box select', () => {
		const config = buildConfig({ onDragSelect: jest.fn() }).getConfig();

		expect(config.cursor?.drag).toStrictEqual({ setScale: true });
		expect(config.hooks?.setSelect).toHaveLength(1);
	});

	it('drags a box across both axes in place of the time range with box select', () => {
		const config = buildConfig({
			onDragSelect: jest.fn(),
			onBoxSelect: jest.fn(),
		}).getConfig();

		expect(config.cursor?.drag).toStrictEqual({
			x: true,
			y: true,
			setScale: false,
			dist: 4,
		});
		// The renderer's hook alone: `onDragSelect` would add the builder's.
		expect(config.hooks?.setSelect).toHaveLength(1);
	});
});

describe('resolveGroupOrder', () => {
	const group = (
		label: string,
		counts: Array<number | null>,
	): HeatmapSeries => ({
		label,
		points: [{ timestamp: 1000, counts }],
	});

	it('puts the biggest contributor first', () => {
		expect(
			resolveGroupOrder([
				group('small', [1, 1]),
				group('big', [40, 2]),
				group('middling', [5, 5]),
			]),
		).toStrictEqual(['big', 'middling', 'small']);
	});

	it('sums every column, not just the first', () => {
		expect(
			resolveGroupOrder([
				{
					label: 'steady',
					points: [
						{ timestamp: 1000, counts: [5] },
						{ timestamp: 1060, counts: [5] },
					],
				},
				{ label: 'spike', points: [{ timestamp: 1000, counts: [9] }] },
			]),
		).toStrictEqual(['steady', 'spike']);
	});

	it('breaks a tie alphabetically, so the order is stable across refetches', () => {
		expect(resolveGroupOrder([group('b', [1]), group('a', [1])])).toStrictEqual([
			'a',
			'b',
		]);
	});

	it('counts a no-data cell as no contribution', () => {
		expect(
			resolveGroupOrder([group('gaps', [null, null]), group('counts', [1])]),
		).toStrictEqual(['counts', 'gaps']);
	});
});

describe('hasMissingCells', () => {
	it('finds a gap anywhere in the grid', () => {
		expect(
			hasMissingCells([
				[1, 2],
				[3, null],
			]),
		).toBe(true);
	});

	it('does not mistake a zero for a gap', () => {
		expect(
			hasMissingCells([
				[0, 0],
				[0, 1],
			]),
		).toBe(false);
	});
});

describe('resolveBoxSelection', () => {
	const TOP_ROW = 3;

	it('turns cells into a time window and the bounds of their rows', () => {
		expect(
			resolveBoxSelection(
				{ startColumn: 1, endColumn: 2, lowRow: 1, highRow: 2 },
				GRID,
				TOP_ROW,
			),
		).toStrictEqual({
			startTime: 1_060_000,
			endTime: 1_180_000,
			lowerBound: 128,
			upperBound: 1024,
		});
	});

	it.each([
		['the lowest row', 0, 0, TOP_ROW, null, 128],
		['the overflow row', 3, 3, TOP_ROW, 1024, null],
		['every visible row of a cropped axis', 0, 1, 1, null, null],
	])(
		'opens the bounds of %s',
		(_, lowRow, highRow, topRow, lowerBound, upperBound) => {
			expect(
				resolveBoxSelection(
					{ startColumn: 0, endColumn: 0, lowRow, highRow },
					GRID,
					topRow,
				),
			).toMatchObject({ lowerBound, upperBound });
		},
	);
});
