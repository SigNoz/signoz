import type uPlot from 'uplot';

import { createInteractionPlugin, type InteractionPlugin } from '../plugin';
import { getInteractionStore, isOverlayUnderCursor } from '../registry';
import { createInteractionStore } from '../store';
import {
	DashboardCursorSync,
	type Hit,
	HitKind,
	HitPriority,
	type InteractionPluginOptions,
	type HitResolver,
} from '../types';

interface FakePlot {
	cursor: {
		event: object | null;
		left: number;
		top: number;
		idx: number | null;
		idxs: Array<number | null>;
	};
	series: Array<{
		label?: string;
		metric?: Record<string, string>;
		show?: boolean;
	}>;
	root: HTMLDivElement;
	yCrosshair: HTMLDivElement;
	over: HTMLDivElement;
	setSeries: jest.Mock;
}

function createFakePlot(
	series: FakePlot['series'] = [{}, { label: 'a' }, { label: 'b' }],
): FakePlot {
	const root = document.createElement('div');
	const yCrosshair = document.createElement('div');
	yCrosshair.className = 'u-cursor-y';
	root.append(yCrosshair);
	return {
		cursor: { event: {}, left: 10, top: 10, idx: 2, idxs: [null, 2, 2] },
		series,
		root,
		yCrosshair,
		over: document.createElement('div'),
		setSeries: jest.fn(),
	};
}

type Hooks = Record<string, (...args: never[]) => void>;

function mount(
	options?: InteractionPluginOptions,
	plot = createFakePlot(),
): {
	store: ReturnType<typeof createInteractionStore>;
	hooks: Hooks;
	plot: FakePlot;
	plugin: InteractionPlugin;
} {
	const store = createInteractionStore();
	const plugin = createInteractionPlugin(store, options);
	const hooks = plugin.hooks as unknown as Hooks;
	hooks.init(plot as never);
	return { store, hooks, plot, plugin };
}

describe('createInteractionPlugin', () => {
	it('registers the plot on init and clears everything on destroy', () => {
		const { store, hooks, plot } = mount();
		expect(store.getState().plot).toBe(plot);
		expect(getInteractionStore(plot as never)).toBe(store);

		hooks.setSeries(plot as never, 1 as never, { focus: true } as never);
		expect(store.getState().hit).not.toBeNull();

		hooks.destroy(plot as never);
		expect(getInteractionStore(plot as never)).toBeUndefined();
		expect(store.getState()).toMatchObject({
			plot: null,
			cursor: null,
			hit: null,
			pinned: null,
		});
	});

	it('keeps resolving after the plot is destroyed and created again', () => {
		const { store, hooks, plot, plugin } = mount();
		hooks.destroy(plot as never);
		expect(store.getState().plot).toBeNull();

		hooks.init(plot as never);
		hooks.setSeries(plot as never, 1 as never, { focus: true } as never);
		expect(store.getState().hit).toMatchObject({ key: 'series:1' });

		plugin.dispose();
		expect(store.getState().resolvers).toStrictEqual([]);
	});

	it('resolves the focused series under an on-plot cursor and nothing off the plot', () => {
		const { store, hooks, plot } = mount();

		hooks.setSeries(plot as never, 1 as never, { focus: true } as never);
		expect(store.getState().focus).toStrictEqual({
			seriesIndex: 1,
			by: 'cursor',
		});
		expect(store.getState().hit).toStrictEqual({
			kind: HitKind.Series,
			key: 'series:1',
			data: { seriesIndex: 1 },
		});

		plot.cursor.left = -10;
		plot.cursor.top = -10;
		hooks.setCursor(plot as never);
		expect(store.getState().hit).toBeNull();
	});

	it('keeps uPlot from focusing a series while an overlay answers', () => {
		const { store, plot, plugin } = mount();
		const distance = (): number =>
			plugin.focusDistance(plot as never, 1, 2, 10, 25);
		expect(distance()).toBe(15);
		expect(isOverlayUnderCursor(plot as never)).toBe(false);

		store.getState().addResolver({
			priority: HitPriority.Overlay,
			resolve: () => ({ kind: 'mark', key: 'mark:1', data: null }),
		});
		expect(distance()).toBe(Infinity);

		plot.cursor.left = -10;
		expect(isOverlayUnderCursor(plot as never)).toBe(false);
	});

	it('asks an overlay once per cursor position, however many series ask', () => {
		const { store, plot, plugin } = mount();
		const resolve = jest.fn<
			ReturnType<HitResolver['resolve']>,
			Parameters<HitResolver['resolve']>
		>(() => ({ kind: 'mark', key: 'mark:1', data: null }));
		store.getState().addResolver({ priority: HitPriority.Overlay, resolve });
		// Adding it under a still cursor resolves once on its own.
		resolve.mockClear();

		[1, 2].forEach((seriesIdx) =>
			plugin.focusDistance(plot as never, seriesIdx, 2, 10, 25),
		);
		expect(resolve).toHaveBeenCalledTimes(1);

		plot.cursor.left = 30;
		plugin.focusDistance(plot as never, 1, 2, 10, 25);
		expect(resolve).toHaveBeenCalledTimes(2);
	});

	it('re-resolves when a chart focuses a series from its own cursor hook', () => {
		const { store, hooks, plot } = mount();
		// uPlot's own focus pass found nothing, then the chart's hook picked a row.
		hooks.setCursor(plot as never);
		expect(store.getState().hit).toBeNull();

		hooks.setSeries(plot as never, 2 as never, { focus: true } as never);
		expect(store.getState().hit).toMatchObject({ key: 'series:2' });

		hooks.setSeries(plot as never, null as never, { focus: true } as never);
		expect(store.getState().hit).toBeNull();
	});

	it('answers a resolver added while the cursor already sits on the plot', () => {
		const { store, hooks, plot } = mount();
		hooks.setCursor(plot as never);
		expect(store.getState().hit).toBeNull();

		const cell: Hit = { kind: 'cell', key: 'cell:1', data: null };
		store
			.getState()
			.addResolver({ priority: HitPriority.Chart, resolve: () => cell });
		expect(store.getState().hit).toBe(cell);
	});

	it('re-resolves under a still cursor, keeping the hit while its key holds', () => {
		const { store, hooks, plot } = mount();
		let key = 'cell:1';
		store.getState().addResolver({
			priority: HitPriority.Chart,
			resolve: () => ({ kind: 'cell', key, data: null }),
		});
		hooks.setCursor(plot as never);
		const first = store.getState().hit;
		hooks.setCursor(plot as never);
		expect(store.getState().hit).toBe(first);

		key = 'cell:2';
		hooks.setCursor(plot as never);
		expect(store.getState().hit).toMatchObject({ key: 'cell:2' });
	});

	it('lets a higher-priority resolver answer first', () => {
		const { store, hooks, plot } = mount();
		const mark: Hit = { kind: 'mark', key: 'mark:1', data: null };
		store.getState().addResolver({ priority: 100, resolve: (): Hit => mark });

		hooks.setSeries(plot as never, 1 as never, { focus: true } as never);
		expect(store.getState().hit).toBe(mark);
	});

	it('keeps the hit object and the idxs array while the cursor stays on the same points', () => {
		const { store, hooks, plot } = mount();
		hooks.setSeries(plot as never, 1 as never, { focus: true } as never);
		const before = store.getState();

		plot.cursor.left = 11;
		hooks.setCursor(plot as never);
		hooks.setLegend(plot as never);
		const after = store.getState();

		expect(after.cursor?.left).toBe(11);
		expect(after.cursor?.idxs).toBe(before.cursor?.idxs);
		expect(after.hit).toBe(before.hit);
	});

	it('ignores the cursor while pinned and drops the pin on new data', () => {
		const { store, hooks, plot } = mount();
		hooks.setSeries(plot as never, 1 as never, { focus: true } as never);
		store.getState().pin();

		plot.cursor.left = 50;
		hooks.setCursor(plot as never);
		hooks.setSeries(plot as never, 2 as never, { focus: true } as never);
		expect(store.getState().cursor?.left).toBe(10);
		expect(store.getState().focus.seriesIndex).toBe(1);

		hooks.setData(plot as never);
		expect(store.getState().pinned).toBeNull();
	});

	describe('sync', () => {
		const groupByService = { A: [{ key: 'service' }] };

		function mountSynced(
			mode: DashboardCursorSync,
			meta: { yAxisUnit: string },
			plot?: FakePlot,
		): ReturnType<typeof mount> & { sub: uPlot.Cursor.Sync.Filter } {
			const mounted = mount(
				{
					sync: {
						key: 'dash',
						mode,
						getMeta: (): {
							yAxisUnit: string;
							groupByPerQuery: typeof groupByService;
						} => ({
							...meta,
							groupByPerQuery: groupByService,
						}),
					},
				},
				plot,
			);
			const sub = mounted.plugin.cursorSync?.filters?.sub;
			if (!sub) {
				throw new Error('sync filter not installed');
			}
			return { ...mounted, sub };
		}

		it('describes uPlot cursor sync per mode', () => {
			expect(
				mountSynced(DashboardCursorSync.Tooltip, { yAxisUnit: 'ms' }).plugin
					.cursorSync,
			).toMatchObject({ key: 'dash', scales: ['x', null] });
			expect(
				mountSynced(DashboardCursorSync.Crosshair, { yAxisUnit: 'ms' }).plugin
					.cursorSync,
			).toMatchObject({ scales: ['x', 'y'] });
			expect(
				createInteractionPlugin(createInteractionStore(), {
					sync: {
						key: 'dash',
						mode: DashboardCursorSync.None,
						getMeta: (): undefined => undefined,
					},
				}).cursorSync,
			).toBeUndefined();
		});

		it('matches a receiver against the source chart it was handed by uPlot', () => {
			const source = mountSynced(
				DashboardCursorSync.Tooltip,
				{ yAxisUnit: 'ms' },
				createFakePlot([
					{},
					{ label: 'frontend', metric: { service: 'frontend' } },
				]),
			);
			source.hooks.setSeries(
				source.plot as never,
				1 as never,
				{ focus: true } as never,
			);

			const receiverPlot = createFakePlot([
				{},
				{ label: 'checkout', metric: { service: 'checkout' } },
				{ label: 'frontend', metric: { service: 'frontend' } },
			]);
			receiverPlot.cursor.event = null;
			const receiver = mountSynced(
				DashboardCursorSync.Tooltip,
				{ yAxisUnit: 'bytes' },
				receiverPlot,
			);

			receiver.sub('mousemove', source.plot as never, 10, 10, 100, 100, 0);
			receiver.hooks.setCursor(receiverPlot as never);

			expect(receiver.store.getState().sync).toStrictEqual({
				show: true,
				matchedSeries: [2],
			});
			expect(receiverPlot.setSeries).toHaveBeenCalledWith(2, { focus: true });
			expect(receiverPlot.yCrosshair.style.display).toBe('none');
			expect(receiver.store.getState().cursor?.viaSync).toBe(true);
		});

		it('keeps the same sync state while the source stays on the same series', () => {
			const source = mountSynced(
				DashboardCursorSync.Tooltip,
				{ yAxisUnit: 'ms' },
				createFakePlot([
					{},
					{ label: 'frontend', metric: { service: 'frontend' } },
				]),
			);
			source.hooks.setSeries(
				source.plot as never,
				1 as never,
				{ focus: true } as never,
			);
			const receiverPlot = createFakePlot([
				{},
				{ label: 'frontend', metric: { service: 'frontend' } },
			]);
			receiverPlot.cursor.event = null;
			const receiver = mountSynced(
				DashboardCursorSync.Tooltip,
				{ yAxisUnit: 'ms' },
				receiverPlot,
			);

			receiver.sub('mousemove', source.plot as never, 10, 10, 100, 100, 0);
			receiver.hooks.setCursor(receiverPlot as never);
			const first = receiver.store.getState().sync;
			receiverPlot.cursor.left = 20;
			receiver.sub('mousemove', source.plot as never, 20, 10, 100, 100, 0);
			receiver.hooks.setCursor(receiverPlot as never);

			expect(receiver.store.getState().sync).toBe(first);
		});
	});
});
