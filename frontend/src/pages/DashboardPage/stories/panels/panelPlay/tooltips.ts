import { expect, waitFor, within } from 'storybook/test';
import type uPlot from 'uplot';

import {
	clickPlot,
	expectTooltipShown,
	hoverPlot,
} from '@/storybook/play/chartTooltip';

import { PANEL_LOAD, type PanelPlayArgs } from './args';
import { expectPanel } from './expectPanel';
import { findPlot, waitForPlot } from './plot';

export { hoverPlot };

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
	clickPlot(findPlot(canvasElement) as uPlot, 0.6, 0.5);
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
