import { expect, waitFor, within } from 'storybook/test';
import type uPlot from 'uplot';

import { PANEL_LOAD, type PanelPlayArgs } from './args';
import { expectPanel } from './expectPanel';
import { findPlot, waitForPlot } from './plot';

/** Moves uPlot's cursor to a fraction of the plot area, as a real pointer would. */
export const hoverPlot = (plot: uPlot, fx: number, fy: number): void => {
	const rect = plot.over.getBoundingClientRect();
	const init = {
		bubbles: true,
		clientX: rect.left + rect.width * fx,
		clientY: rect.top + rect.height * fy,
	};
	plot.over.dispatchEvent(new MouseEvent('mouseenter', init));
	plot.over.dispatchEvent(new MouseEvent('mousemove', init));
};

const expectTooltipShown = async (): Promise<HTMLElement> => {
	const container = await within(document.body).findByTestId(
		'tooltip-plugin-container',
		{},
		PANEL_LOAD,
	);
	await waitFor(
		() => expect(container).toHaveAttribute('aria-hidden', 'false'),
		PANEL_LOAD,
	);
	return container;
};

export const expectSeriesTooltip = async (
	canvasElement: HTMLElement,
	args: PanelPlayArgs,
): Promise<HTMLElement> => {
	await expectPanel(canvasElement, args);
	const plot = await waitForPlot(canvasElement, args.series);
	hoverPlot(plot, 0.6, 0.5);
	const container = await expectTooltipShown();
	await expect(
		within(container).getByTestId('uplot-tooltip-container'),
	).toBeInTheDocument();
	return container;
};

export const expectPinnedSeriesTooltip = async (
	canvasElement: HTMLElement,
	args: PanelPlayArgs,
): Promise<void> => {
	const container = await expectSeriesTooltip(canvasElement, args);
	const plot = findPlot(canvasElement) as uPlot;
	const rect = plot.over.getBoundingClientRect();
	const init = {
		bubbles: true,
		clientX: rect.left + rect.width * 0.6,
		clientY: rect.top + rect.height * 0.5,
	};
	// The press and release first: uPlot swallows a click it cannot match to a press,
	// taking it for the end of a drag.
	['mousedown', 'mouseup', 'click'].forEach((type) => {
		plot.over.dispatchEvent(new MouseEvent(type, init));
	});
	await waitFor(
		() => expect(container).toHaveAttribute('data-pinned', 'true'),
		PANEL_LOAD,
	);
};

export const expectHeatmapTooltip = async (
	canvasElement: HTMLElement,
	args: PanelPlayArgs,
): Promise<void> => {
	await expectPanel(canvasElement, args);
	let plot: uPlot | undefined;
	await waitFor(async () => {
		plot = findPlot(canvasElement);
		await expect(plot).toBeDefined();
	}, PANEL_LOAD);
	hoverPlot(plot as uPlot, 0.5, 0.5);
	const container = await expectTooltipShown();
	await expect(
		within(container).getByTestId('heatmap-tooltip'),
	).toBeInTheDocument();
};
