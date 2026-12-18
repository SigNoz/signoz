/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, screen, userEvent, within } from 'storybook/test';

import { LATENCIES } from './tanStackTableView';

interface PlayContext {
	canvasElement: HTMLElement;
}

export const openPageSizeMenu = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await userEvent.click(
		await within(canvasElement).findByTestId('pagination-page-size'),
	);
	await screen.findByRole('listbox');
};

export const openRowActionsMenu = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	const firstRow = within(canvasElement).getByTestId('tanstack-actions-table');

	await userEvent.hover(firstRow.querySelector('tbody tr') as HTMLElement);
	await userEvent.click(
		await within(firstRow).findByLabelText('Service actions'),
	);
	await expect(
		await screen.findByRole('menuitem', { name: 'Open service details' }),
	).toBeVisible();
};

export const openLatencyHeaderFilter = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await userEvent.click(
		await within(canvasElement).findByTestId('column-filter-latency'),
	);
	await expect(
		await screen.findByTestId('column-filter-latency-popup'),
	).toHaveTextContent(LATENCIES[0]);
};

export const hoverTooltipRow = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	const table = within(canvasElement).getByTestId('tanstack-tooltips-table');

	await userEvent.hover(table.querySelector('tbody tr') as HTMLElement);
	// Both tooltips are rendered by the hovered row, so this is what says the
	// control has something to hold open.
	await screen.findByText('Restarts in the last 24 hours');
};
