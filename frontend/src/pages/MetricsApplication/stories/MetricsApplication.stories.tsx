import type { Meta, StoryObj } from '@storybook/react-vite';
import ROUTES from 'constants/routes';
import { expect, screen, waitFor, within } from 'storybook/test';
import { renderAtRoute } from '@/storybook/renderAtRoute';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';
import { CHART_LOAD } from '@/storybook/play/constants';
import {
	clickPlot,
	expectTooltipShown,
	hoverPlot,
	waitForChart,
} from '@/storybook/play/chartTooltip';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import MetricsApplication from '../MetricsApplication';
import {
	openApDexSettings,
	openDownloadMenu,
} from './__story_mockdata__/metricsApplication.play';
import { metricsApplicationMocks } from './MetricsApplication.stories.mocks';

type MetricsApplicationArgs = PageStoryArgs<typeof metricsApplicationMocks>;

const pageStory = storyMocks(metricsApplicationMocks, { layout: 'app' });

/**
 * One service: its latency, rate and error panels, its top and entry point
 * operations, and the apdex setting the panels read.
 *
 * Route: `/services/:servicename`.
 */
const meta = {
	title: 'Pages/Services/Detail',
	tags: ['play'],
	component: MetricsApplication,
	// The page reads the service out of the pathname, so it renders under its own
	// route rather than being mounted on its own.
	render: renderAtRoute(ROUTES.SERVICE_METRICS, MetricsApplication),
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<MetricsApplicationArgs>;

export default meta;

type Story = StoryObj<MetricsApplicationArgs>;

/**
 * A service's overview: latency, rate, apdex and error percentage over the
 * selected range, with the key operations behind them.
 */
export const Default: Story = {};

/**
 * The latency chart clicked: the context menu opens at the point, and the hover
 * tooltip is not pinned under it.
 */
export const LatencyChartMenu: Story = {
	play: async ({ canvasElement }): Promise<void> => {
		const plot = await waitForChart(
			within(canvasElement).getByTestId('service_latency'),
		);
		hoverPlot(plot, 0.6, 0.5);
		const tooltip = await expectTooltipShown();
		clickPlot(plot, 0.6, 0.5);
		await screen.findByText('View in Traces', {}, CHART_LOAD);
		await waitFor(() => expect(tooltip).toHaveAttribute('data-pinned', 'false'));
	},
};

/**
 * The apdex chart hovered: a formula alone offers no actions, so the tooltip
 * carries no hint.
 */
export const ApdexTooltip: Story = {
	play: async ({ canvasElement }): Promise<void> => {
		const plot = await waitForChart(
			within(canvasElement).getByTestId('service_apdex'),
		);
		hoverPlot(plot, 0.3, 0.5);
		const tooltip = await expectTooltipShown();
		await expect(
			within(tooltip).queryByTestId('chart-tooltip-footer'),
		).not.toBeInTheDocument();
	},
};

/**
 * The overview read from span metrics, which the `use_span_metrics` flag
 * switches it to: histogram latency and the metrics key operations table.
 */
export const SpanMetrics: Story = {
	args: { mode: 'span-metrics' },
};

/** The database calls the service makes, by system and by upstream. */
export const DatabaseCalls: Story = {
	args: { tab: 'DB_CALL_METRICS' },
};

/** The calls the service makes out of the mesh, by address. */
export const ExternalCalls: Story = {
	args: { tab: 'EXTERNAL_METRICS' },
};

/** Every available operation and graph series, for the page's densest layout. */
export const DenseOperations: Story = {
	args: { operations: 10, series: 6 },
};

/** The real empty table branch when this service has no top or entry-point operations. */
export const NoOperations: Story = {
	args: { operations: 0 },
};

/**
 * The Download menu on the top operations table, open: the formats the rows can
 * be taken away in.
 */
export const DownloadMenu: Story = {
	play: openDownloadMenu,
};

/** The apdex threshold popover, opened from the overview's settings control. */
export const ApDexSettingsOpen: Story = {
	play: openApDexSettings,
};
