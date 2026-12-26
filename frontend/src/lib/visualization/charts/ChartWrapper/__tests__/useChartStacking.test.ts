import { renderHook } from '@testing-library/react';
import { UPlotConfigBuilder } from 'lib/uPlotV2/config/UPlotConfigBuilder';
import { StackMode } from 'lib/uPlotV2/config/types';
import uPlot from 'uplot';

import { useChartStacking } from 'lib/visualization/charts/ChartWrapper/useChartStacking';

type Hooks = Record<string, (...args: unknown[]) => void>;

function createConfig(stack: StackMode | Record<string, StackMode>): {
	config: UPlotConfigBuilder;
	hooks: Hooks;
} {
	const hooks: Hooks = {};
	const stackModes = typeof stack === 'string' ? { y: stack } : stack;
	const config = {
		series: [],
		getStackModes: (): Record<string, StackMode> => ({ ...stackModes }),
		hasStacking: (): boolean =>
			Object.values(stackModes).some((mode) => mode !== StackMode.None),
		addHook: jest.fn((type: string, hook: (...args: unknown[]) => void) => {
			hooks[type] = hook;
			return jest.fn();
		}),
	} as unknown as UPlotConfigBuilder;
	return { config, hooks };
}

const data = [[1], [30], [10]] as unknown as uPlot.AlignedData;

describe('useChartStacking', () => {
	it('returns the data untouched and registers nothing when the config says `none`', () => {
		const { config } = createConfig(StackMode.None);
		const { result } = renderHook(() => useChartStacking({ data, config }));

		expect(result.current).toBe(data);
		expect(config.addHook).not.toHaveBeenCalled();
	});

	it('treats a missing config as unstacked', () => {
		const { result } = renderHook(() => useChartStacking({ data, config: null }));

		expect(result.current).toBe(data);
	});

	it('accumulates raw values when the config declares `normal`', () => {
		const { config } = createConfig(StackMode.Normal);
		const { result } = renderHook(() => useChartStacking({ data, config }));

		expect(result.current).toStrictEqual([[1], [40], [10]]);
	});

	it('rescales each column to its total when the config declares `percent`', () => {
		const { config } = createConfig(StackMode.Percent);
		const { result } = renderHook(() => useChartStacking({ data, config }));

		expect(result.current).toStrictEqual([[1], [100], [25]]);
	});

	it('leaves series on a scale with no stack mode raw', () => {
		const { config } = createConfig(StackMode.Percent);
		(config as { series: unknown[] }).series = [
			{ props: { scaleKey: 'y' } },
			{ props: { scaleKey: 'y:lat' } },
		];
		const { result } = renderHook(() => useChartStacking({ data, config }));

		expect(result.current).toStrictEqual([[1], [100], [10]]);
	});

	it('stacks each scale in its own mode', () => {
		const { config } = createConfig({
			y: StackMode.Normal,
			'y:lat': StackMode.Percent,
		});
		(config as { series: unknown[] }).series = [
			{ props: { scaleKey: 'y' } },
			{ props: { scaleKey: 'y' } },
			{ props: { scaleKey: 'y:lat' } },
			{ props: { scaleKey: 'y:lat' } },
		];
		const wide: uPlot.AlignedData = [[1], [30], [10], [3], [1]];
		const { result } = renderHook(() => useChartStacking({ data: wide, config }));

		expect(result.current).toStrictEqual([[1], [40], [10], [100], [25]]);
	});

	it('stacks an axis whose id holds a comma or an equals sign', () => {
		const { config } = createConfig({ 'y:a,b=c': StackMode.Normal });
		(config as { series: unknown[] }).series = [
			{ props: { scaleKey: 'y:a,b=c' } },
			{ props: { scaleKey: 'y:a,b=c' } },
		];
		const { result } = renderHook(() => useChartStacking({ data, config }));

		expect(result.current).toStrictEqual([[1], [40], [10]]);
	});

	it('restacks when a mode on the same config changes, and only then', () => {
		const stackModes = { y: StackMode.Normal };
		const { config } = createConfig(stackModes);
		const { result, rerender } = renderHook(() =>
			useChartStacking({ data, config }),
		);
		const stacked = result.current;

		rerender();
		expect(result.current).toBe(stacked);

		stackModes.y = StackMode.Percent;
		rerender();
		expect(result.current).toStrictEqual([[1], [100], [25]]);
	});

	it('registers the uPlot hooks that re-stack on data and visibility changes', () => {
		const { config } = createConfig(StackMode.Normal);
		renderHook(() => useChartStacking({ data, config }));

		expect(
			(config.addHook as jest.Mock).mock.calls.map(([type]) => type),
		).toStrictEqual(['setData', 'setSeries']);
	});

	it('re-stacks from the raw values when the legend hides a series', () => {
		const { config, hooks } = createConfig(StackMode.Normal);
		renderHook(() => useChartStacking({ data, config }));

		const plot = {
			data: [[1]],
			series: [{}, { show: true }, { show: false }],
			delBand: jest.fn(),
			addBand: jest.fn(),
			setData: jest.fn(),
		};
		hooks.setSeries(plot, 2, { show: false });

		// The hidden series keeps its raw value and stops contributing to the total.
		expect(plot.setData).toHaveBeenCalledWith([[1], [30], [10]]);
		expect(plot.delBand).toHaveBeenCalledWith(null);
	});

	it('ignores a focus-only setSeries so hovering does not re-stack', () => {
		const { config, hooks } = createConfig(StackMode.Normal);
		renderHook(() => useChartStacking({ data, config }));

		const plot = {
			data: [[1]],
			series: [{}, { show: true }, { show: true }],
			delBand: jest.fn(),
			addBand: jest.fn(),
			setData: jest.fn(),
		};
		hooks.setSeries(plot, 1, { focus: true });

		expect(plot.setData).not.toHaveBeenCalled();
	});
});
