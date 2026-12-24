import {
	createTestPlot,
	resolveHit,
} from 'lib/uPlotV2/__tests__/fixtures/testPlot';
import { StackMode } from 'lib/uPlotV2/config/types';
import { createInteractionPlugin } from 'lib/uPlotV2/interaction/plugin';
import { createInteractionStore } from 'lib/uPlotV2/interaction/store';
import { type Hit, HitPriority } from 'lib/uPlotV2/interaction/types';
import type uPlot from 'uplot';

import { buildDistributionConfig } from '../config';
import { resolveDistributionBars, resolveDistributionXAxis } from '../layout';
import { DistributionHitKind } from '../types';

// Buckets ≤ 10, (10, 20], (20, 40], > 40 in slots [0, 1] … [3, 4]. Only (10, 20] is occupied.
const xAxis = resolveDistributionXAxis([10, 20, 40]);
const counts = [
	[0, 4, 0, 0],
	[0, 6, 0, 0],
];

/** The config's cursor hook and the resolver that reports what it found. */
function setCursorHook(drawnCounts = counts): {
	hook: (u: uPlot) => void;
	resolve: () => Hit | null;
} {
	const builder = buildDistributionConfig({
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
		hasMarkers: false,
	});
	const [hook] = builder.getConfig().hooks?.setCursor ?? [];
	const [resolver] = builder.getHitResolvers();
	return {
		hook: hook as (u: uPlot) => void,
		resolve: (): Hit | null => resolveHit(resolver, createTestPlot()),
	};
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
			hasMarkers: false,
		}).getConfig();

		expect(config.cursor?.drag).toMatchObject({ x: false, y: false });
	});
});

describe('buildDistributionConfig setCursor', () => {
	it('resolves the group under the cursor as the bar hit', () => {
		const { u, redraw } = plotAt(1.5, 8);
		const { hook, resolve } = setCursorHook();

		hook(u);

		expect(resolve()).toStrictEqual({
			kind: DistributionHitKind.Bar,
			key: 'bar:1:1',
			data: { bucket: 1, series: 1 },
		});
		expect(redraw).toHaveBeenCalledWith(true, false);
	});

	it('resolves the nearest group above the stack, dimming the rest', () => {
		const { u, redraw } = plotAt(1.5, 50);
		const { hook, resolve } = setCursorHook();

		hook(u);

		expect(resolve()).toMatchObject({ data: { bucket: 1, series: 1 } });
		expect(redraw).toHaveBeenCalledWith(true, false);
	});

	it('keeps a hit over an empty bucket, naming no group', () => {
		const { hook, resolve } = setCursorHook();
		const { u, redraw } = plotAt(1.5, 8);
		hook(u);
		redraw.mockClear();

		u.cursor.left = 2.5;
		u.cursor.top = 1;
		hook(u);

		expect(resolve()).toMatchObject({
			key: 'bar:2:none',
			data: { bucket: 2, series: null },
		});
		expect(redraw).toHaveBeenCalledWith(true, false);
	});

	it('names no group and no bucket while an overlay is under the cursor', () => {
		const { hook, resolve } = setCursorHook();
		const { u, redraw } = plotAt(1.5, 8);
		const store = createInteractionStore();
		createInteractionPlugin(store).hooks.init(u);
		store.getState().addResolver({
			priority: HitPriority.Overlay,
			resolve: () => ({ kind: 'mark', key: 'mark:1', data: null }),
		});

		hook(u);

		expect(resolve()).toBeNull();
		expect(redraw).not.toHaveBeenCalled();
	});

	it('resolves nothing off the plot', () => {
		const { hook, resolve } = setCursorHook();
		const { u } = plotAt(1.5, 8);
		hook(u);

		u.cursor.left = -1;
		hook(u);

		expect(resolve()).toBeNull();
	});

	it('resolves nothing over an empty bucket when every group is hidden', () => {
		const { u } = plotAt(2.5, 1);
		const { hook, resolve } = setCursorHook([]);

		hook(u);

		expect(resolve()).toBeNull();
	});
});
