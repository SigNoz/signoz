import { StackMode } from 'lib/uPlotV2/config/types';
import type {
	UPlotConfigBuilder as Builder,
	UPlotConfigBuilder,
} from 'lib/uPlotV2/config/UPlotConfigBuilder';
import type uPlot from 'uplot';

import { resolveDistributionBars, resolveDistributionXAxis } from '../layout';
import { buildDistributionConfig } from '../config';
import { DistributionHitKind } from '../types';

// Buckets ≤ 10, (10, 20], (20, 40], > 40 in slots [0, 1] … [3, 4]. Only (10, 20] is occupied.
const xAxis = resolveDistributionXAxis([10, 20, 40]);
const counts = [
	[0, 4, 0, 0],
	[0, 6, 0, 0],
];

function buildConfig(
	drawnCounts = counts,
	markers: Parameters<typeof buildDistributionConfig>[0]['markers'] = [],
): UPlotConfigBuilder {
	return buildDistributionConfig({
		id: 'panel-1',
		xAxis,
		layout: resolveDistributionBars({
			xAxis,
			counts: drawnCounts,
			stack: StackMode.Normal,
			isLogY: false,
		}),
		labels: drawnCounts.map((_, index) => `group-${index}`),
		colors: drawnCounts.map(() => '#ff0000'),
		stack: StackMode.Normal,
		isLogY: false,
		isDarkMode: true,
		markers,
	});
}

/** The chart's own hook; the overlay lines plugin registers its hook first. */
function setCursorHook(drawnCounts = counts): (u: uPlot) => void {
	const hooks = buildConfig(drawnCounts).getConfig().hooks?.setCursor ?? [];
	return hooks[hooks.length - 1] as (u: uPlot) => void;
}

/** Pixels are values, so the cursor sits at `(left, top)` in scale space. */
function plotAt(
	left: number,
	top: number,
): {
	u: uPlot;
	setSeries: jest.MockedFunction<uPlot['setSeries']>;
	redraw: jest.MockedFunction<uPlot['redraw']>;
} {
	const setSeries = jest.fn() as jest.MockedFunction<uPlot['setSeries']>;
	const redraw = jest.fn() as jest.MockedFunction<uPlot['redraw']>;
	const plot: Partial<uPlot> = {
		cursor: { left, top },
		posToVal: (position: number) => position,
		setSeries,
		redraw,
	};
	return { u: plot as uPlot, setSeries, redraw };
}

describe('buildDistributionConfig cursor', () => {
	it('turns off drag-to-zoom', () => {
		const config = buildDistributionConfig({
			id: 'panel-1',
			xAxis,
			layout: resolveDistributionBars({
				xAxis,
				counts,
				stack: StackMode.Normal,
				isLogY: false,
			}),
			labels: ['group-0', 'group-1'],
			colors: ['#ff0000', '#ff0000'],
			stack: StackMode.Normal,
			isLogY: false,
			isDarkMode: true,
			markers: [],
		}).getConfig();

		expect(config.cursor?.drag).toMatchObject({ x: false, y: false });
	});
});

describe('buildDistributionConfig tooltip hit', () => {
	const resolve = (left: number, top: number): unknown =>
		buildConfig().getTooltipHitResolver()?.(plotAt(left, top).u);

	it('names the bucket and the nearest group under the cursor', () => {
		expect(resolve(1.5, 8)).toStrictEqual({
			kind: DistributionHitKind.Bucket,
			key: 'bucket:1:1',
			data: { bucket: 1, series: 1 },
		});
	});

	it('names an empty bucket with no group, so it still gets a tooltip', () => {
		expect(resolve(2.5, 1)).toStrictEqual({
			kind: DistributionHitKind.Bucket,
			key: 'bucket:2:',
			data: { bucket: 2, series: null },
		});
	});

	it('resolves nothing off the plot', () => {
		expect(resolve(-1, 8)).toBeNull();
	});

	it('resolves a percentile line over a bucket, and no group with it', () => {
		const p50 = { percentile: 50, value: 15, axisValue: 1.5, isOverflow: false };
		const config: Builder = buildConfig(counts, [p50]);
		const { u, setSeries } = plotAt(1.5, 8);
		const over = document.createElement('div');
		Object.defineProperty(over, 'clientHeight', { value: 100 });
		Object.assign(u, {
			over,
			root: document.createElement('div'),
			scales: { x: { min: 0, max: 4 } },
			valToPos: (value: number): number => value,
		});
		const hooks = config.getConfig().hooks ?? {};
		const run = (list: unknown[] = []): void =>
			list.forEach((hook) => (hook as (plot: uPlot) => void)(u));
		run(hooks.init);
		run(hooks.draw);

		expect(config.getTooltipHitResolver()?.(u)).toStrictEqual({
			kind: DistributionHitKind.Percentile,
			key: 'percentile:p50',
			data: { members: [p50], isCluster: false },
		});
		run(hooks.setCursor);
		expect(setSeries).not.toHaveBeenCalled();
	});
});

describe('buildDistributionConfig setCursor', () => {
	it('focuses the group under the cursor, 1-based as uPlot counts series', () => {
		const { u, setSeries, redraw } = plotAt(1.5, 8);

		setCursorHook()(u);

		expect(setSeries).toHaveBeenCalledWith(2, { focus: true });
		expect(redraw).toHaveBeenCalledWith(true, false);
	});

	it('focuses the nearest group above the stack, dimming the rest', () => {
		const { u, setSeries, redraw } = plotAt(1.5, 50);

		setCursorHook()(u);

		expect(setSeries).toHaveBeenCalledWith(2, { focus: true });
		expect(redraw).toHaveBeenCalledWith(true, false);
	});

	it('focuses nothing over an empty bucket, so no group dims', () => {
		const hook = setCursorHook();
		const { u, setSeries, redraw } = plotAt(1.5, 8);
		hook(u);
		redraw.mockClear();

		u.cursor.left = 2.5;
		u.cursor.top = 1;
		hook(u);

		expect(setSeries).toHaveBeenLastCalledWith(null, { focus: true });
		expect(redraw).toHaveBeenCalledWith(true, false);
	});

	it('focuses nothing off the plot', () => {
		const hook = setCursorHook();
		const { u, setSeries } = plotAt(1.5, 8);
		hook(u);

		u.cursor.left = -1;
		hook(u);

		expect(setSeries).toHaveBeenLastCalledWith(null, { focus: true });
	});

	it('focuses nothing over an empty bucket when every group is hidden', () => {
		const { u, setSeries } = plotAt(2.5, 1);

		setCursorHook([])(u);

		expect(setSeries).not.toHaveBeenCalled();
	});
});
