/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import {
	clickPlot,
	hoverPlot,
	waitForChart,
} from '@/storybook/play/chartTooltip';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import type { MeterArgs } from '../MeterExplorer.stories.mocks';

interface PlayContext {
	canvasElement: HTMLElement;
	args: MeterArgs;
}

/** The page fetches before it renders its filters, which outlasts the 1s default. */
const untilLoaded = { timeout: 15_000 };

/** The "Show Quick Filters" button has no label, so it is found by the header slot it renders in. */
const SHOW_QUICK_FILTERS = '.explore-header-left-actions button';

export const openQuickFiltersSettings = async (): Promise<void> => {
	// The settings control renders disabled while its permission check is in
	// flight and is swapped for the enabled one once the check answers, so it is
	// looked up again on every attempt; a click on the disabled one is dropped in
	// silence.
	const control = await waitFor(() => {
		const settings = screen.getByTestId('settings-icon-container');

		expect(settings).not.toHaveAttribute('aria-disabled', 'true');

		return settings;
	}, untilLoaded);

	await userEvent.click(control);
	await screen.findByText('Edit quick filters', undefined, untilLoaded);
};

export const dirtyQuickFiltersSettings = async (): Promise<void> => {
	await openQuickFiltersSettings();

	// One Remove per added filter; the first row's is the one clicked.
	const [removeFilter] = await screen.findAllByRole('button', {
		name: 'Remove',
	});

	await userEvent.click(removeFilter);
	await screen.findByRole('button', { name: 'Save changes' });
};

export const hideQuickFilters = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (args.tab !== 'explorer') {
		return;
	}

	const collapse = await screen.findByRole(
		'button',
		{ name: 'Collapse Filters' },
		untilLoaded,
	);

	await userEvent.click(collapse);

	const showQuickFilters = await waitFor(() => {
		const button = canvasElement.querySelector<HTMLElement>(SHOW_QUICK_FILTERS);

		expect(button).not.toBeNull();

		return button as HTMLElement;
	}, untilLoaded);

	await userEvent.hover(showQuickFilters);

	await waitFor(async () => {
		const [tooltip] = await screen.findAllByText('Show Quick Filters');

		await expect(tooltip).toBeVisible();
	});
};

/**
 * Clicks an hourly log bar on the Meter tab. The cost meter offers its own
 * actions, not the dashboard's: Meter Explorer, and the logs behind the bar.
 * Low on the plot, so the click lands inside a bar.
 */
export const openLogBarActions = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (
		args.dataState !== 'loaded' ||
		args.tab === 'explorer' ||
		!args.signals.includes('logs')
	) {
		return;
	}

	const panel = await within(canvasElement).findByTestId(
		'panel-log-count',
		{},
		untilLoaded,
	);
	const plot = await waitForChart(panel);
	hoverPlot(plot, 0.5, 0.95);
	clickPlot(plot, 0.5, 0.95);

	await screen.findByTestId('drilldown-open-meter-explorer', {}, untilLoaded);
	await expect(
		screen.getByTestId('drilldown-view-ingested-logs'),
	).toBeInTheDocument();
	await expect(
		screen.queryByTestId('drilldown-breakout'),
	).not.toBeInTheDocument();
};
