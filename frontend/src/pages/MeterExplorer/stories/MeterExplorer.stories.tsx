import type { Meta, StoryObj } from '@storybook/react-vite';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';

import {
	dirtyQuickFiltersSettings,
	hideQuickFilters,
	openQuickFiltersSettings,
} from './__story_mockdata__/meter.play';
import { meterMocks, type MeterArgs } from './MeterExplorer.stories.mocks';
import MeterExplorerPage from '../MeterExplorerPage';
import { showSavedViewLinkControl } from '@/storybook/msw/__story_mockdata__/savedViewLink';

const pageStory = storyMocks(meterMocks, { layout: 'app' });

/**
 * What the workspace is metered for, per signal: the explorer over `query_range`,
 * its saved views and the billing notice above them.
 *
 * Routes: `/meter` and `/meter/explorer`.
 */
const meta = {
	title: 'Pages/Metering/Cost Meter',
	tags: ['play'],
	component: MeterExplorerPage,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<MeterArgs>;

export default meta;

type Story = StoryObj<MeterArgs>;

/**
 * The Meter tab over the last day: what the workspace ingested in total, then
 * the hourly count and size of log records, of spans, and the metric datapoints
 * behind the bill.
 */
export const Default: Story = {};

/**
 * The Explorer tab with a meter metric staged, so the bar chart, the quick
 * filters and the query builder all show what a saved cost query looks like.
 */
export const Explorer: Story = {
	args: { tab: 'explorer' },
};

/**
 * A workspace that has not sent telemetry yet: the totals read zero and every
 * section reports no data. Its quick filters and saved views are unset too, so
 * the Explorer tab is empty from here as well.
 */
export const NoUsage: Story = {
	args: { signals: [], quickFilters: 0, savedViews: 0 },
};

/** Meter usage where only logs are currently ingesting. */
export const PartialIngestion: Story = {
	args: { signals: ['logs'] },
};

/** The Explorer tab with no quick filters configured. */
export const ExplorerWithoutQuickFilters: Story = {
	args: { tab: 'explorer', quickFilters: 0 },
};

/** The editable quick-filter settings panel, which lives on the Explorer tab. */
export const QuickFiltersSettings: Story = {
	args: { tab: 'explorer' },
	play: openQuickFiltersSettings,
};

/** Settings with an unsaved filter removal and the fixed action footer. */
export const QuickFiltersSettingsDirty: Story = {
	args: { tab: 'explorer' },
	play: dirtyQuickFiltersSettings,
};

/**
 * A day inside the meter's beta phase: a cloud workspace is warned that data
 * before 22 August 2025 may be inaccurate.
 */
export const BetaPhase: Story = {
	args: { timeRange: 'august-2025' },
};

/** A 30-minute window: the breakdown warns that meter data aggregates hourly. */
export const ShortRange: Story = {
	args: { timeRange: 'last-30-minutes' },
};

/** A returning user who closed the UTC billing notice. */
export const BillingNoticeDismissed: Story = {
	args: { billingNotice: false },
};

/** The Explorer tab with quick filters collapsed, hovering the button that brings them back. */
export const QuickFiltersHidden: Story = {
	args: { tab: 'explorer' },
	play: hideQuickFilters,
};

/** Opened from a copied saved view link, while the view is still loading. */
export const OpeningSavedView: Story = {
	args: { tab: 'explorer', savedViewLink: 'opening' },
	argTypes: showSavedViewLinkControl,
};
