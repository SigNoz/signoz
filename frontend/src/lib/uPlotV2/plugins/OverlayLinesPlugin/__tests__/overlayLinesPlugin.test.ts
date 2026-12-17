import { within } from 'tests/test-utils';
import type uPlot from 'uplot';

import { UPlotConfigBuilder } from '../../../config/UPlotConfigBuilder';
import { applyOverlayLines, createOverlayLines } from '../overlayLinesPlugin';
import type { OverlayLine } from '../types';

const PLOT_WIDTH = 300;
const PLOT_HEIGHT = 200;

/** Pixels are values: a line at value 100 sits 100px in. */
function createFakePlot(cursor = { left: -10, top: -10 }): {
	plot: uPlot;
	over: HTMLDivElement;
	crosshair: HTMLDivElement;
} {
	const root = document.createElement('div');
	const over = document.createElement('div');
	const crosshair = document.createElement('div');
	crosshair.className = 'u-cursor-x';
	Object.defineProperty(over, 'clientWidth', { value: PLOT_WIDTH });
	Object.defineProperty(over, 'clientHeight', { value: PLOT_HEIGHT });
	root.append(over, crosshair);
	const plot = {
		root,
		over,
		cursor,
		scales: { x: { min: 0, max: PLOT_WIDTH } },
		valToPos: (value: number): number => value,
	};
	return { plot: plot as unknown as uPlot, over, crosshair };
}

interface Percentile {
	percentile: number;
	label?: string;
}

const LINES: OverlayLine<Percentile>[] = [
	{ key: 'a', value: 100, data: { percentile: 50, label: 'p50' } },
	{ key: 'b', value: 220, data: { percentile: 99 } },
	{ key: 'off', value: 400, data: { percentile: 99, label: 'p99' } },
];

/** Labelled by the first member; a group of unlabelled lines draws a diamond. */
const label = (members: Percentile[]): string | undefined => members[0].label;

function mount(
	cursor?: { left: number; top: number },
	options: { lines?: OverlayLine<Percentile>[]; clusterPx?: number } = {},
): ReturnType<typeof createFakePlot> & {
	plugin: ReturnType<typeof createOverlayLines<'line', Percentile>>;
} {
	const fake = createFakePlot(cursor);
	const plugin = createOverlayLines({
		kind: 'line',
		lines: options.lines ?? LINES,
		label,
		clusterPx: options.clusterPx,
	});
	plugin.hooks.init(fake.plot);
	plugin.hooks.draw(fake.plot);
	return { ...fake, plugin };
}

const lineKeys = (over: HTMLElement): Array<string | undefined> =>
	within(over)
		.getAllByTestId('overlay-line')
		.map((line) => line.dataset.key);

describe('createOverlayLines', () => {
	it('draws each line in the x range at its position, and leaves out the rest', () => {
		const { over } = mount();

		const lines = within(over).getAllByTestId('overlay-line');
		expect(lines.map((line) => line.dataset.key)).toStrictEqual(['a', 'b']);
		expect(lines[0].style.left).toBe('100px');
		expect(lines[1].style.left).toBe('220px');
	});

	it('labels a line with text pills at both ends, and an unlabelled one with diamonds', () => {
		const { over } = mount();

		const [labelled, unlabelled] = within(over).getAllByTestId('overlay-line');
		expect(
			within(labelled)
				.getAllByTestId('overlay-badge')
				.map((badge) => badge.textContent),
		).toStrictEqual(['p50', 'p50']);
		expect(
			within(unlabelled)
				.getAllByTestId('overlay-badge')
				.map((badge) => badge.textContent),
		).toStrictEqual(['', '']);
	});

	it('resolves the line nearest the cursor as a hit carrying its data', () => {
		const { plot, plugin } = mount({ left: 103, top: 80 });

		expect(plugin.resolveHit(plot)).toStrictEqual({
			kind: 'line',
			key: 'line:a',
			data: { members: [{ percentile: 50, label: 'p50' }], isCluster: false },
		});
	});

	it('resolves nothing away from every line, or off the plot', () => {
		const { plot, plugin } = mount({ left: 150, top: 80 });

		expect(plugin.resolveHit(plot)).toBeNull();
		Object.assign(plot.cursor, { left: -10, top: -10 });
		expect(plugin.resolveHit(plot)).toBeNull();
	});

	it('resolves a line whose bottom badge is under the cursor', () => {
		// Badges fall back to 16px square around the line; the bottom one sits on the plot's edge.
		const { plot, plugin } = mount({ left: 107, top: PLOT_HEIGHT - 4 });

		expect(plugin.resolveHit(plot)?.key).toBe('line:a');
	});

	it('marks the hovered line and hides the crosshair until the cursor leaves it', () => {
		const { plot, plugin, over, crosshair } = mount({ left: 221, top: 50 });

		plugin.hooks.setCursor(plot);
		const [a, b] = within(over).getAllByTestId('overlay-line');
		expect(b.dataset.hovered).toBe('true');
		expect(a.dataset.hovered).toBe('false');
		expect(crosshair.style.visibility).toBe('hidden');
		// The layer's flag veils the plot and fades the other lines.
		expect(within(over).getByTestId('overlay-lines').dataset.hovered).toBe(
			'true',
		);

		Object.assign(plot.cursor, { left: 150, top: 50 });
		plugin.hooks.setCursor(plot);
		expect(b.dataset.hovered).toBe('false');
		expect(crosshair.style.visibility).toBe('');
		expect(within(over).getByTestId('overlay-lines').dataset.hovered).toBe(
			'false',
		);
	});

	it('stacks badges that would overlap into rows', () => {
		const rect = jest
			.spyOn(HTMLElement.prototype, 'getBoundingClientRect')
			.mockReturnValue({ width: 20, height: 16 } as DOMRect);
		const { over } = mount(undefined, {
			lines: [
				{ key: 'a', value: 100, data: { percentile: 50, label: 'p50' } },
				{ key: 'b', value: 110, data: { percentile: 90, label: 'p90' } },
			],
		});

		const [a, b] = within(over).getAllByTestId('overlay-line');
		expect(a.style.getPropertyValue('--badge-offset')).toBe('0px');
		expect(b.style.getPropertyValue('--badge-offset')).toBe('18px');
		rect.mockRestore();
	});

	it('draws lines at one value as a stack: one element, a count, blended colours, every member on the hit', () => {
		const { plot, plugin, over } = mount(
			{ left: 100, top: 50 },
			{
				lines: [
					{ key: 'a', value: 100, color: 'red', data: { percentile: 90 } },
					{ key: 'b', value: 100, color: 'blue', data: { percentile: 99 } },
				],
			},
		);

		expect(lineKeys(over)).toStrictEqual(['a+b']);
		const [stack] = within(over).getAllByTestId('overlay-line');
		expect(stack.dataset.group).toBe('stack');
		expect(stack.style.getPropertyValue('--line-color')).toBe('red');
		expect(stack.style.getPropertyValue('--shape-fill')).toBe(
			'linear-gradient(45deg, red, blue)',
		);
		expect(stack.style.getPropertyValue('--dash-period')).toBe('12px');
		expect(within(stack).getAllByTestId('overlay-badge')[0].textContent).toBe(
			'2',
		);
		expect(plugin.resolveHit(plot)).toStrictEqual({
			kind: 'line',
			key: 'line:a+b',
			data: {
				members: [{ percentile: 90 }, { percentile: 99 }],
				isCluster: false,
			},
		});
	});

	it('clusters lines within the threshold on screen, ringed by their colours', () => {
		const { plot, plugin, over } = mount(
			{ left: 105, top: 50 },
			{
				clusterPx: 24,
				lines: [
					{ key: 'a', value: 100, color: 'red', data: { percentile: 90 } },
					{ key: 'b', value: 110, color: 'blue', data: { percentile: 99 } },
					{ key: 'c', value: 200, data: { percentile: 50, label: 'p50' } },
				],
			},
		);

		expect(lineKeys(over)).toStrictEqual(['a+b', 'c']);
		const [cluster, single] = within(over).getAllByTestId('overlay-line');
		expect(cluster.dataset.group).toBe('cluster');
		expect(cluster.style.left).toBe('105px');
		expect(cluster.style.getPropertyValue('--shape-fill')).toBe(
			'conic-gradient(from -45deg, red 0deg 180deg, blue 180deg 360deg)',
		);
		expect(single.dataset.group).toBeUndefined();
		expect(plugin.resolveHit(plot)?.data).toStrictEqual({
			members: [{ percentile: 90 }, { percentile: 99 }],
			isCluster: true,
		});
	});

	it('keeps nearby lines apart without a threshold', () => {
		const { over } = mount(undefined, {
			lines: [
				{ key: 'a', value: 100, data: { percentile: 90 } },
				{ key: 'b', value: 110, data: { percentile: 99 } },
			],
		});

		expect(lineKeys(over)).toStrictEqual(['a', 'b']);
	});

	it('replaces the lines in place and removes the layer on destroy', () => {
		const { plot, plugin, over } = mount();

		plugin.setLines([
			{ key: 'c', value: 50, data: { percentile: 10, label: 'p10' } },
		]);
		expect(lineKeys(over)).toStrictEqual(['c']);

		plugin.hooks.destroy(plot);
		expect(within(over).queryByTestId('overlay-lines')).not.toBeInTheDocument();
	});

	it('keeps every series out of focus while a line is hovered', () => {
		const { plot, plugin } = mount({ left: 103, top: 80 });
		const builder = new UPlotConfigBuilder({ id: 'overlay' });
		applyOverlayLines(builder, plugin);
		const dist = builder.getConfig().cursor?.focus?.dist;

		expect(dist?.(plot, 1, 0, 50, 60)).toBe(Infinity);
		Object.assign(plot.cursor, { left: 150, top: 80 });
		expect(dist?.(plot, 1, 0, 50, 60)).toBe(10);
	});

	it('leaves a chart that disabled series focus disabled', () => {
		const { plugin } = mount();
		const builder = new UPlotConfigBuilder({ id: 'overlay' });
		builder.setCursor({ focus: { prox: -1 } });
		applyOverlayLines(builder, plugin);

		expect(builder.getConfig().cursor?.focus?.prox).toBe(-1);
	});

	it('re-tests the cursor after the lines move', () => {
		const { plot, plugin } = mount({ left: 103, top: 80 });

		expect(plugin.resolveHit(plot)?.key).toBe('line:a');
		plugin.setLines([{ key: 'z', value: 250, data: { percentile: 1 } }]);
		expect(plugin.resolveHit(plot)).toBeNull();
	});
});
