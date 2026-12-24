import React from 'react';
import { act, render, within } from 'tests/test-utils';
import type uPlot from 'uplot';

import { UPlotConfigBuilder } from '../../config/UPlotConfigBuilder';
import { PlotContextProvider } from '../../context/PlotContext';
import { createInteractionPlugin } from '../../interaction/plugin';
import { createInteractionStore } from '../../interaction/store';
import type { CursorSnapshot, Hit } from '../../interaction/types';
import OverlayLayer from '../OverlayLayer';
import type { OverlayItem } from '../types';
import { createTestPlot } from '../../__tests__/fixtures/testPlot';

/** Pixels are values: the x scale runs 0–200 over 200 CSS px. */
function createFakePlot(): uPlot {
	const root = document.createElement('div');
	const crosshair = document.createElement('div');
	crosshair.className = 'u-cursor-x';
	crosshair.dataset.testid = 'crosshair';
	root.append(crosshair);
	const over = document.createElement('div');
	Object.defineProperty(over, 'clientHeight', { value: 100 });
	return createTestPlot({
		root,
		over,
		scales: { x: { min: 0, max: 200 } },
		valToPos: (value: number): number => value,
		cursor: { left: -10, top: -10, idxs: [] },
		series: [{}],
	});
}

const ITEMS: OverlayItem<string>[] = [
	{ key: 'a', at: 40, color: '#f00', data: 'a' },
	{ key: 'b', at: 40, color: '#0f0', data: 'b' },
	{ key: 'c', at: 120, data: 'c' },
	{ key: 'r', from: 150, to: 180, data: 'r' },
];

/** Fires the builder's init hooks, as uPlot does once the plot exists. */
function initPlot(config: UPlotConfigBuilder, plot: uPlot): void {
	act(() => {
		config
			.getConfig()
			.hooks?.init?.forEach((hook) =>
				hook?.(plot, { width: 100, height: 100, series: [] }, []),
			);
	});
}

function mount(
	items = ITEMS,
	label?: (members: string[]) => string | undefined,
): {
	plot: uPlot;
	config: UPlotConfigBuilder;
	store: ReturnType<typeof createInteractionStore>;
	resolve: (left: number, top: number) => Hit | null;
	relabel: (label: (members: string[]) => string) => void;
	unmount: () => void;
} {
	const plot = createFakePlot();
	const config = new UPlotConfigBuilder({ id: 'panel-1' });
	const store = createInteractionStore();
	createInteractionPlugin(store).hooks.init(plot);
	const layer = (text: typeof label): JSX.Element => (
		<PlotContextProvider>
			<OverlayLayer
				config={config}
				kind="mark"
				items={items}
				label={text}
				shouldDimOnHover
			/>
		</PlotContextProvider>
	);
	const { rerender, unmount } = render(layer(label));
	initPlot(config, plot);
	const resolve = (left: number, top: number): Hit | null => {
		const cursor: CursorSnapshot = {
			left,
			top,
			idx: null,
			idxs: [],
			viaSync: false,
		};
		return config.getHitResolvers()[0].resolve(plot, cursor, store.getState());
	};
	return {
		plot,
		config,
		store,
		resolve,
		relabel: (next): void => rerender(layer(next)),
		unmount,
	};
}

describe('OverlayLayer', () => {
	it('draws points inside the plot area, stacking those at one value', () => {
		const { plot } = mount();

		const points = within(plot.over).getAllByTestId('overlay-point');
		expect(points.map((point) => point.dataset.key)).toStrictEqual([
			'["a","b"]',
			'["c"]',
		]);
		expect(points[0]).toHaveAttribute('data-group', 'stack');
		expect(points[0]).toHaveStyle({ left: '40px' });
		expect(points[1]).not.toHaveAttribute('data-group');
	});

	it('draws a range as a band between its ends', () => {
		const { plot } = mount();

		const range = within(plot.over).getByTestId('overlay-range');
		expect(range).toHaveStyle({ left: '150px', width: '30px' });
	});

	it('labels a badge from its members, or counts a stack on a diamond', () => {
		const { plot } = mount(ITEMS, (members) =>
			members.length === 1 ? members[0].toUpperCase() : undefined,
		);

		const [stack, single] = within(plot.over).getAllByTestId('overlay-point');
		expect(within(single).getAllByTestId('overlay-badge')[0]).toHaveTextContent(
			'C',
		);
		expect(within(stack).getAllByTestId('overlay-badge')[0]).toHaveTextContent(
			'2',
		);
	});

	it('measures its badges again when their text changes', () => {
		const measure = jest
			.spyOn(HTMLElement.prototype, 'getBoundingClientRect')
			.mockImplementation(function rect(this: HTMLElement) {
				return new DOMRect(0, 0, (this.textContent?.length ?? 0) * 10, 10);
			});
		const { resolve, relabel } = mount();
		expect(resolve(90, 5)).toBeNull();

		relabel((members) => `deployment ${members.join()}`);

		expect(resolve(90, 5)?.key).toBe('mark:["a","b"]');
		measure.mockRestore();
	});

	it('resolves the group under the cursor as a hit of its kind', () => {
		const { resolve } = mount();

		expect(resolve(42, 50)).toStrictEqual({
			kind: 'mark',
			key: 'mark:["a","b"]',
			data: { members: ['a', 'b'], isCluster: false },
		});
		expect(resolve(165, 50)).toMatchObject({ data: { members: ['r'] } });
		expect(resolve(80, 50)).toBeNull();
	});

	it('marks the hovered group from the store and hides the crosshair', () => {
		const { plot, store } = mount();
		const [stack] = within(plot.over).getAllByTestId('overlay-point');

		act(() => {
			store.setState({
				hit: { kind: 'mark', key: 'mark:["a","b"]', data: null },
			});
		});

		expect(stack).toHaveAttribute('data-hovered', 'true');
		expect(within(plot.over).getByTestId('overlay-layer')).toHaveAttribute(
			'data-hovered',
			'true',
		);
		expect(within(plot.root).getByTestId('crosshair')).toHaveStyle({
			visibility: 'hidden',
		});

		act(() => {
			store.setState({ hit: null });
		});
		expect(stack).toHaveAttribute('data-hovered', 'false');
		expect(within(plot.root).getByTestId('crosshair')).not.toHaveStyle({
			visibility: 'hidden',
		});
	});

	it('restores the crosshair when it unmounts while a mark is hovered', () => {
		const { plot, store, unmount } = mount();
		act(() => {
			store.setState({
				hit: { kind: 'mark', key: 'mark:["a","b"]', data: null },
			});
		});

		unmount();

		expect(within(plot.root).getByTestId('crosshair')).not.toHaveStyle({
			visibility: 'hidden',
		});
	});

	it('hands the store a new resolver when the marks move, so it asks again', () => {
		const plot = createFakePlot();
		const config = new UPlotConfigBuilder({ id: 'panel-1' });
		createInteractionPlugin(createInteractionStore()).hooks.init(plot);
		const ui = (items: OverlayItem<string>[]): React.ReactElement => (
			<PlotContextProvider>
				<OverlayLayer config={config} kind="mark" items={items} />
			</PlotContextProvider>
		);
		const { rerender } = render(ui(ITEMS));
		initPlot(config, plot);
		const listener = jest.fn<void, []>();
		config.onHitResolversChange(listener);
		const [before] = config.getHitResolvers();

		rerender(ui(ITEMS.map((item) => ({ ...item, key: `${item.key}-next` }))));

		expect(config.getHitResolvers()).toHaveLength(1);
		expect(config.getHitResolvers()[0]).not.toBe(before);
		expect(listener).toHaveBeenCalled();
	});

	it('removes its resolver and hooks on unmount', () => {
		const plot = createFakePlot();
		const config = new UPlotConfigBuilder({ id: 'panel-1' });
		const { unmount } = render(
			<PlotContextProvider>
				<OverlayLayer config={config} kind="mark" items={ITEMS} />
			</PlotContextProvider>,
		);
		initPlot(config, plot);
		expect(config.getHitResolvers()).toHaveLength(1);

		unmount();

		expect(config.getHitResolvers()).toHaveLength(0);
		expect(config.getConfig().hooks?.init ?? []).toHaveLength(0);
	});
});
