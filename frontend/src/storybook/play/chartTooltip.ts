import type { UPlotHostElement } from 'lib/uPlotV2/components/UPlotChart/utils';
import { expect, waitFor, within } from 'storybook/test';
import type uPlot from 'uplot';

/** A chart fetches before it draws, which outlasts the 1s default. */
export const CHART_LOAD = { timeout: 15_000 };

/** The first chart's live uPlot instance under `root`. */
export const findPlot = (root: ParentNode): uPlot | undefined =>
	[...root.querySelectorAll<UPlotHostElement>('div')].find(
		(node) => node.__uplot,
	)?.__uplot;

/** How long the same instance must stay before it counts as settled. */
const SETTLE_MS = 300;

/**
 * The first chart under `root`, once it has drawn a series and stopped being
 * rebuilt: a page can recreate a chart right after its first draw, say on a
 * legend measure, and events sent to the old one reach a detached element.
 */
export const waitForChart = async (root: ParentNode): Promise<uPlot> => {
	let last: uPlot | undefined;
	let since = 0;
	await waitFor(async () => {
		const found = findPlot(root);
		if (found !== last) {
			last = found;
			since = Date.now();
		}
		await expect(found?.over.isConnected).toBe(true);
		await expect(found?.series.slice(1).some((series) => series.show)).toBe(true);
		await expect(Date.now() - since).toBeGreaterThanOrEqual(SETTLE_MS);
	}, CHART_LOAD);
	return last as uPlot;
};

const pointerAt = (plot: uPlot, fx: number, fy: number): MouseEventInit => {
	const rect = plot.over.getBoundingClientRect();
	return {
		bubbles: true,
		clientX: rect.left + rect.width * fx,
		clientY: rect.top + rect.height * fy,
	};
};

/** Moves uPlot's cursor to a fraction of the plot area, as a real pointer would. */
export const hoverPlot = (plot: uPlot, fx: number, fy: number): void => {
	const init = pointerAt(plot, fx, fy);
	plot.over.dispatchEvent(new MouseEvent('mouseenter', init));
	plot.over.dispatchEvent(new MouseEvent('mousemove', init));
};

/** Clicks the plot at a fraction of its area. The press and release first: uPlot
 *  swallows a click it cannot match to a press, taking it for the end of a drag. */
export const clickPlot = (plot: uPlot, fx: number, fy: number): void => {
	const init = pointerAt(plot, fx, fy);
	['mousedown', 'mouseup', 'click'].forEach((type) => {
		plot.over.dispatchEvent(new MouseEvent(type, init));
	});
};

/** The tooltip that is showing; a page with several charts has one per chart. */
export const expectTooltipShown = (): Promise<HTMLElement> =>
	waitFor(() => {
		const shown = within(document.body)
			.getAllByTestId('tooltip-plugin-container')
			.find((element) => element.getAttribute('aria-hidden') === 'false');
		if (!shown) {
			throw new Error('no chart tooltip is showing');
		}
		return shown;
	}, CHART_LOAD);
