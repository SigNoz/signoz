/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import {
	clickPlot,
	expectTooltipShown,
	hoverPlot,
	waitForChart,
} from '@/storybook/play/chartTooltip';
import { CHART_LOAD } from '@/storybook/play/constants';

import { showsOverviewGraphs } from './metricsApplication';

interface PlayContext {
	canvasElement: HTMLElement;
	args: Parameters<typeof showsOverviewGraphs>[0];
}

export const openDownloadMenu = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await userEvent.click(
		await within(canvasElement).findByTestId(
			'download-menu-trigger',
			{},
			{ timeout: 15000 },
		),
	);
	await screen.findByRole('menu');
};

export const openApDexSettings = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	const trigger = await waitFor(
		() => {
			const found = canvasElement.querySelector<HTMLElement>(
				'.ap-dex-settings-popover-content button',
			);

			if (!found) {
				throw new Error('Apdex settings control is not rendered');
			}

			return found;
		},
		{ timeout: 15000 },
	);

	await userEvent.click(trigger);
	await screen.findByText(/apdex threshold/i);
};

/** Clicks the latency chart: the menu opens at the point and the tooltip stays unpinned. */
export const openLatencyMenu = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!showsOverviewGraphs(args)) {
		return;
	}
	const plot = await waitForChart(
		within(canvasElement).getByTestId('service_latency'),
	);
	hoverPlot(plot, 0.6, 0.5);
	const tooltip = await expectTooltipShown();
	clickPlot(plot, 0.6, 0.5);
	await screen.findByText('View in Traces', {}, CHART_LOAD);
	await waitFor(() => expect(tooltip).toHaveAttribute('data-pinned', 'false'));
};

/** Hovers the loaded apdex chart: a formula alone offers no actions, so no hint. */
export const hoverApdexWithoutHint = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (!showsOverviewGraphs(args)) {
		return;
	}
	const card = await within(canvasElement).findByTestId('apdex', {}, CHART_LOAD);
	const plot = await waitForChart(card);
	hoverPlot(plot, 0.3, 0.5);
	const tooltip = await expectTooltipShown();
	await expect(
		within(tooltip).queryByTestId('chart-tooltip-footer'),
	).not.toBeInTheDocument();
};
