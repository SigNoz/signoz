import { within } from 'tests/test-utils';
import type uPlot from 'uplot';

import { createOverlayLines } from '../overlayLinesPlugin';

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

const LINES = [
	{ key: 'a', value: 100, label: 'p50', data: { percentile: 50 } },
	{ key: 'b', value: 220, data: { percentile: 99 } },
	{ key: 'off', value: 400, label: 'p99', data: { percentile: 99 } },
];

function mount(cursor?: { left: number; top: number }): ReturnType<
	typeof createFakePlot
> & {
	plugin: ReturnType<typeof createOverlayLines<'line', { percentile: number }>>;
} {
	const fake = createFakePlot(cursor);
	const plugin = createOverlayLines({ kind: 'line', lines: LINES });
	plugin.hooks.init(fake.plot);
	plugin.hooks.draw(fake.plot);
	return { ...fake, plugin };
}

describe('createOverlayLines', () => {
	it('draws each line in the x range at its position, and hides the rest', () => {
		const { over } = mount();

		const lines = within(over).getAllByTestId('overlay-line');
		expect(lines.map((line) => line.dataset.key)).toStrictEqual([
			'a',
			'b',
			'off',
		]);
		expect(lines[0].style.left).toBe('100px');
		expect(lines[1].style.left).toBe('220px');
		expect(lines[2].style.display).toBe('none');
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
			data: { percentile: 50 },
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

		Object.assign(plot.cursor, { left: 150, top: 50 });
		plugin.hooks.setCursor(plot);
		expect(b.dataset.hovered).toBe('false');
		expect(crosshair.style.visibility).toBe('');
	});

	it('stacks badges that would overlap into rows', () => {
		const rect = jest
			.spyOn(HTMLElement.prototype, 'getBoundingClientRect')
			.mockReturnValue({ width: 20, height: 16 } as DOMRect);
		const fake = createFakePlot();
		const plugin = createOverlayLines({
			kind: 'line',
			lines: [
				{ key: 'a', value: 100, label: 'p50', data: null },
				{ key: 'b', value: 110, label: 'p90', data: null },
			],
		});
		plugin.hooks.init(fake.plot);
		plugin.hooks.draw(fake.plot);

		const [a, b] = within(fake.over).getAllByTestId('overlay-line');
		expect(a.style.getPropertyValue('--badge-offset')).toBe('0px');
		expect(b.style.getPropertyValue('--badge-offset')).toBe('18px');
		rect.mockRestore();
	});

	it('replaces the lines in place and removes the layer on destroy', () => {
		const { plot, plugin, over } = mount();

		plugin.setLines([
			{ key: 'c', value: 50, label: 'p10', data: { percentile: 10 } },
		]);
		expect(
			within(over)
				.getAllByTestId('overlay-line')
				.map((line) => line.dataset.key),
		).toStrictEqual(['c']);

		plugin.hooks.destroy(plot);
		expect(within(over).queryByTestId('overlay-lines')).not.toBeInTheDocument();
	});
});
