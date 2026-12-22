import { getToolTipValue } from 'components/Graph/yAxisConfig';
import { uPlotXAxisValuesFormat } from 'lib/uPlotLib/utils/constants';
import type uPlot from 'uplot';

import type { AxisProps } from '../types';
import { UPlotAxisBuilder } from '../UPlotAxisBuilder';

jest.mock('components/Graph/yAxisConfig', () => ({
	getToolTipValue: jest.fn(),
}));

const createAxisProps = (overrides: Partial<AxisProps> = {}): AxisProps => ({
	scaleKey: 'x',
	label: 'Time',
	isDarkMode: false,
	show: true,
	...overrides,
});

describe('UPlotAxisBuilder', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	it('keeps a titled axis margin past its title', () => {
		const titled = new UPlotAxisBuilder(
			createAxisProps({ scaleKey: 'y', label: 'p95', outerMargin: 12 }),
		).getConfig();
		const untitled = new UPlotAxisBuilder(
			createAxisProps({ scaleKey: 'y', label: undefined, outerMargin: 12 }),
		).getConfig();
		const size = (config: typeof titled): number =>
			(config.size as uPlot.Axis.Size)(
				{ axes: [{ ticks: { size: 4 } }] } as unknown as uPlot,
				[],
				0,
				0,
			);

		expect(titled.labelSize).toBe(42);
		expect(size(titled)).toBe(size(untitled) - 12);
	});

	it('builds basic axis config with defaults', () => {
		const builder = new UPlotAxisBuilder(
			createAxisProps({
				scaleKey: 'x',
				label: 'Time',
			}),
		);

		const config = builder.getConfig();

		expect(config.scale).toBe('x');
		expect(config.label).toBe('Time');
		expect(config.labelGap).toBe(8);
		expect(config.show).toBe(true);
		expect(config.side).toBe(2);
		expect(config.gap).toBe(5);

		// Default grid and ticks are created
		expect(config.grid).toStrictEqual({
			stroke: 'rgba(0,0,0,0.5)',
			width: 0.2,
			show: true,
		});
		expect(config.ticks).toStrictEqual({
			width: 0.3,
			show: true,
		});
	});

	it('sets config values when provided', () => {
		const builder = new UPlotAxisBuilder(
			createAxisProps({
				scaleKey: 'x',
				label: 'Time',
				show: false,
				side: 0,
				gap: 10,
				grid: {
					stroke: '#ff0000',
					width: 1,
					show: false,
				},
				ticks: {
					stroke: '#00ff00',
					width: 1,
					show: false,
					size: 10,
				},
				values: ['1', '2', '3'],
				space: 20,
				size: 100,
				stroke: '#0000ff',
			}),
		);
		const config = builder.getConfig();
		expect(config.scale).toBe('x');
		expect(config.label).toBe('Time');
		expect(config.show).toBe(false);
		expect(config.gap).toBe(10);
		expect(config.grid).toStrictEqual({
			stroke: '#ff0000',
			width: 1,
			show: false,
		});
		expect(config.ticks).toStrictEqual({
			stroke: '#00ff00',
			width: 1,
			show: false,
			size: 10,
		});
		expect(config.values).toStrictEqual(['1', '2', '3']);
		expect(config.space).toBe(20);
		expect(config.size).toBe(100);
		expect(config.stroke).toBe('#0000ff');
	});

	it('merges custom grid config over defaults and respects isDarkMode and isLogScale', () => {
		const builder = new UPlotAxisBuilder(
			createAxisProps({
				isDarkMode: true,
				isLogScale: true,
				grid: {
					width: 1,
				},
			}),
		);

		const config = builder.getConfig();

		expect(config.grid).toStrictEqual({
			// stroke falls back to theme-based default when not provided
			stroke: 'rgba(231,233,237,0.3)',
			// provided width overrides default
			width: 1,
			// show falls back to default when not provided
			show: true,
		});
	});

	it('draws the axis line by default, styled like the grid', () => {
		const config = new UPlotAxisBuilder(
			createAxisProps({ isDarkMode: true, grid: { width: 0.5 } }),
		).getConfig();

		expect(config.border).toStrictEqual({
			show: true,
			stroke: config.grid?.stroke,
			width: 0.5,
		});
	});

	it('leaves the axis line off when showBorder is false', () => {
		expect(
			new UPlotAxisBuilder(createAxisProps({ showBorder: false })).getConfig(),
		).not.toHaveProperty('border');
	});

	it('leaves the axis line off when the grid is hidden', () => {
		expect(
			new UPlotAxisBuilder(createAxisProps({ grid: { show: false } })).getConfig(),
		).not.toHaveProperty('border');
	});

	it('passes explicit splits and a label filter through to uPlot', () => {
		const splits = jest.fn();
		const filter = jest.fn();
		const config = new UPlotAxisBuilder(
			createAxisProps({ splits, filter }),
		).getConfig();

		expect(config.splits).toBe(splits);
		expect(config.filter).toBe(filter);
	});

	it('uses provided ticks config when present and falls back to defaults otherwise', () => {
		const customTicks = { width: 1, show: false };
		const withTicks = new UPlotAxisBuilder(
			createAxisProps({
				ticks: customTicks,
			}),
		);
		const withoutTicks = new UPlotAxisBuilder(createAxisProps());

		expect(withTicks.getConfig().ticks).toBe(customTicks);
		expect(withoutTicks.getConfig().ticks).toStrictEqual({
			width: 0.3,
			show: true,
		});
	});

	it('uses time-based X-axis values formatter when the caller declares a time axis', () => {
		const builder = new UPlotAxisBuilder(
			createAxisProps({
				scaleKey: 'x',
				isTimeAxis: true,
			}),
		);

		const config = builder.getConfig();

		expect(config.values).toBe(uPlotXAxisValuesFormat);
	});

	it('does not attach X-axis datetime formatter for a non-time axis', () => {
		const builder = new UPlotAxisBuilder(
			createAxisProps({
				scaleKey: 'x',
				isTimeAxis: false,
			}),
		);

		const config = builder.getConfig();

		expect(config.values).toBeUndefined();
	});

	it('builds Y-axis values formatter that delegates to getToolTipValue', () => {
		const yBuilder = new UPlotAxisBuilder(
			createAxisProps({
				scaleKey: 'y',
				yAxisUnit: 'ms',
				decimalPrecision: 3,
			}),
		);

		const config = yBuilder.getConfig();
		expect(typeof config.values).toBe('function');

		(getToolTipValue as jest.Mock).mockImplementation(
			(value: string, unit?: string, precision?: unknown) =>
				`formatted:${value}:${unit}:${precision}`,
		);

		// Simulate uPlot calling the values formatter
		const valuesFn = config.values as unknown as (
			self: uPlot,
			vals: unknown[],
		) => string[];
		const result = valuesFn({} as uPlot, [1, null, 2, Number.NaN]);

		expect(getToolTipValue).toHaveBeenCalledTimes(2);
		expect(getToolTipValue).toHaveBeenNthCalledWith(1, '1', 'ms', 3);
		expect(getToolTipValue).toHaveBeenNthCalledWith(2, '2', 'ms', 3);

		// Null/NaN values should map to empty strings
		expect(result).toStrictEqual([
			'formatted:1:ms:3',
			'',
			'formatted:2:ms:3',
			'',
		]);
	});

	it('adds dynamic size calculator only for Y-axis when size is not provided', () => {
		const yBuilder = new UPlotAxisBuilder(
			createAxisProps({
				scaleKey: 'y',
			}),
		);
		const xBuilder = new UPlotAxisBuilder(
			createAxisProps({
				scaleKey: 'x',
			}),
		);

		const yConfig = yBuilder.getConfig();
		const xConfig = xBuilder.getConfig();

		expect(typeof yConfig.size).toBe('function');
		expect(xConfig.size).toBeUndefined();
	});

	it('uses explicit size function when provided', () => {
		const sizeFn: uPlot.Axis.Size = jest.fn(() => 100) as uPlot.Axis.Size;

		const builder = new UPlotAxisBuilder(
			createAxisProps({
				scaleKey: 'y',
				size: sizeFn,
			}),
		);

		const config = builder.getConfig();
		expect(config.size).toBe(sizeFn);
	});

	it('builds stroke color based on stroke and isDarkMode', () => {
		const explicitStroke = new UPlotAxisBuilder(
			createAxisProps({
				stroke: '#ff0000',
			}),
		);
		const darkStroke = new UPlotAxisBuilder(
			createAxisProps({
				stroke: undefined,
				isDarkMode: true,
			}),
		);
		const lightStroke = new UPlotAxisBuilder(
			createAxisProps({
				stroke: undefined,
				isDarkMode: false,
			}),
		);

		expect(explicitStroke.getConfig().stroke).toBe('#ff0000');
		expect(darkStroke.getConfig().stroke).toBe('white');
		expect(lightStroke.getConfig().stroke).toBe('black');
	});

	it('uses explicit values formatter when provided', () => {
		const customValues: uPlot.Axis.Values = jest.fn(() => ['a', 'b', 'c']);

		const builder = new UPlotAxisBuilder(
			createAxisProps({
				scaleKey: 'y',
				values: customValues,
			}),
		);

		const config = builder.getConfig();

		expect(config.values).toBe(customValues);
	});

	it('formats a custom scale key as a value axis', () => {
		const builder = new UPlotAxisBuilder(createAxisProps({ scaleKey: 'custom' }));

		const config = builder.getConfig();

		expect(typeof config.values).toBe('function');
	});

	it('includes space in config when provided', () => {
		const builder = new UPlotAxisBuilder(
			createAxisProps({ scaleKey: 'y', space: 50 }),
		);

		const config = builder.getConfig();

		expect(config.space).toBe(50);
	});

	it('omits the X-axis datetime formatter when no time axis is declared', () => {
		const builder = new UPlotAxisBuilder(createAxisProps({ scaleKey: 'x' }));
		expect(builder.getConfig().values).toBeUndefined();
	});

	it('should return the existing size when cycleNum > 1', () => {
		const builder = new UPlotAxisBuilder(createAxisProps({ scaleKey: 'y' }));

		const config = builder.getConfig();
		const sizeFn = config.size;
		expect(typeof sizeFn).toBe('function');

		const mockAxis = {
			_size: 80,
			ticks: { size: 10 },
			font: ['12px sans-serif'],
		};
		const mockSelf = {
			axes: [mockAxis],
			ctx: { measureText: jest.fn(() => ({ width: 60 })), font: '' },
		} as unknown as uPlot;

		const result = (
			sizeFn as (s: uPlot, v: string[], a: number, c: number) => number
		)(
			mockSelf,
			['100', '200'],
			0,
			2, // cycleNum > 1
		);

		expect(result).toBe(80);
	});

	it('should invoke the size calculator and compute from text width when cycleNum <= 1', () => {
		const builder = new UPlotAxisBuilder(
			createAxisProps({ scaleKey: 'y', gap: 8 }),
		);

		const config = builder.getConfig();
		const sizeFn = config.size;
		expect(typeof sizeFn).toBe('function');

		const mockAxis = {
			ticks: { size: 12 },
			font: ['12px sans-serif'],
		};
		const measureText = jest.fn(() => ({ width: 48 }));
		const mockSelf = {
			axes: [mockAxis],
			ctx: {
				measureText,
				get font() {
					return '';
				},
				set font(_v: string) {
					/* noop */
				},
			},
		} as unknown as uPlot;

		const result = (
			sizeFn as (s: uPlot, v: string[], a: number, c: number) => number
		)(
			mockSelf,
			['10', '2000ms'],
			0,
			0, // cycleNum <= 1
		);

		expect(measureText).toHaveBeenCalledWith('2000ms');
		expect(result).toBeGreaterThanOrEqual(12 + 8);
	});

	it('merge updates axis props', () => {
		const builder = new UPlotAxisBuilder(
			createAxisProps({ scaleKey: 'y', label: 'Original' }),
		);

		builder.merge({ label: 'Merged', yAxisUnit: 'bytes' });

		const config = builder.getConfig();

		expect(config.label).toBe('Merged');
		expect(config.values).toBeDefined();
	});
});

describe('UPlotAxisBuilder value x axis', () => {
	it('formats a non-time x axis with its unit', () => {
		(getToolTipValue as jest.Mock).mockReturnValue('1.2K req/s');
		const config = new UPlotAxisBuilder(
			createAxisProps({ scaleKey: 'x', isTimeAxis: false, yAxisUnit: 'reqps' }),
		).getConfig();

		const values = (config.values as uPlot.Axis.DynamicValues)(
			{} as uPlot,
			[1200],
			0,
			0,
			0,
		);

		expect(values).toStrictEqual(['1.2K req/s']);
		expect(getToolTipValue).toHaveBeenCalledWith('1200', 'reqps', undefined);
	});

	it('leaves a non-time x axis to uPlot when nothing says how to format it', () => {
		const config = new UPlotAxisBuilder(
			createAxisProps({ scaleKey: 'x', isTimeAxis: false }),
		).getConfig();

		expect(config.values).toBeUndefined();
	});
});

describe('UPlotAxisBuilder out-of-range splits', () => {
	it('leaves a split the scale cannot place unlabelled', () => {
		(getToolTipValue as jest.Mock).mockImplementation((v: string) => `${v} ms`);
		const config = new UPlotAxisBuilder(
			createAxisProps({ scaleKey: 'y', yAxisUnit: 'ms' }),
		).getConfig();
		const u = { scales: { y: { min: 0, max: 1000 } } } as unknown as uPlot;

		const values = (config.values as uPlot.Axis.DynamicValues)(
			u,
			[-10, 0, 500, 5000],
			0,
			0,
			0,
		);

		expect(values).toStrictEqual(['', '0 ms', '500 ms', '']);
	});

	it('formats and sizes any non-x scale as a value axis', () => {
		const config = new UPlotAxisBuilder(
			createAxisProps({ scaleKey: 'y:lat', yAxisUnit: 'ms' }),
		).getConfig();
		const plot: Partial<uPlot> = { scales: { 'y:lat': { min: 0, max: 100 } } };

		(config.values as (u: uPlot, t: number[]) => string[])(plot as uPlot, [50]);

		expect(getToolTipValue).toHaveBeenCalledWith('50', 'ms', undefined);
		expect(typeof config.size).toBe('function');
	});

	it('keeps the axis line on a hidden grid when showBorder is set', () => {
		const config = new UPlotAxisBuilder(
			createAxisProps({ grid: { show: false }, showBorder: true }),
		).getConfig();

		expect(config.border).toMatchObject({ show: true });
	});
});
