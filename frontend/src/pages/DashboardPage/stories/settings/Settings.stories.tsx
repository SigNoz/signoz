import type { ComponentType } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import ROUTES from 'constants/routes';
import { renderAtRoute } from '@/storybook/renderAtRoute';
import { screen, userEvent, within } from 'storybook/test';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import {
	clickWhenEnabled,
	dashboardMocks,
	expectToast,
	openSettings,
} from '../DashboardPage.stories.mocks';
import {
	openDefaultTimeRange,
	showDefaultTimeRange,
} from '../__story_mockdata__/dashboard.play';

import DashboardPage from '../../DashboardPage';

type DashboardArgs = PageStoryArgs<typeof dashboardMocks>;

const pageStory = storyMocks(dashboardMocks, { layout: 'app' });

/**
 * The dashboard's settings drawer on its Overview and Publish tabs: the name,
 * icon, description and tags, the cross-panel sync mode, and the public link.
 * The Publish tab only exists on cloud and enterprise licenses.
 *
 * Route: `/dashboard/:dashboardId`.
 */
const meta = {
	title: 'Pages/Dashboards/Detail/Settings',
	tags: ['authz', 'play'],
	component: DashboardPage as ComponentType<DashboardArgs>,
	render: renderAtRoute(ROUTES.DASHBOARD, DashboardPage),
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<DashboardArgs>;

export default meta;

type Story = StoryObj<DashboardArgs>;

/** The drawer as Configure opens it, on the Overview tab. */
export const Overview: Story = {
	play: async ({ canvasElement }) => {
		await openSettings(canvasElement);
		await screen.findByText('Sync Mode');
	},
};

/**
 * A dashboard whose image is a logo: the picker keeps it as the selected first
 * option, ahead of the icons it offers.
 */
export const OverviewLogo: Story = {
	...Overview,
	args: { image: '/assets/Logos/rails' },
};

/** Two fields edited, so the footer counts them and offers to save or discard. */
export const OverviewUnsavedChanges: Story = {
	play: async ({ canvasElement }) => {
		await openSettings(canvasElement);
		await userEvent.type(
			await screen.findByTestId('dashboard-name-field'),
			' (v2)',
		);
		await userEvent.type(
			screen.getByTestId('dashboard-desc-field'),
			' Owned by the platform team.',
		);
		await screen.findByText('2 unsaved changes');
	},
};

/** The icon picker beside the name, open on the system icons. */
export const OverviewIconPicker: Story = {
	play: async ({ canvasElement }) => {
		const panel = await openSettings(canvasElement);

		await userEvent.click(within(panel).getAllByRole('combobox')[0]);
		await screen.findByRole('listbox');
	},
};

/**
 * Sync set to Tooltip, which adds the choice between every series and only the
 * ones that share the group-by.
 */
export const OverviewTooltipSync: Story = {
	play: async ({ canvasElement }) => {
		await openSettings(canvasElement);
		await userEvent.click(await screen.findByRole('radio', { name: 'Tooltip' }));
		await screen.findByText('Synced Tooltip Series');
	},
};

/**
 * The Default time range select open: the 30 minute default first, then the
 * time picker's presets.
 */
export const OverviewDefaultTimeRangeOpen: Story = {
	play: openDefaultTimeRange,
};

/**
 * A dashboard stored with `1s`, which no option matches: the select shows it
 * as an extra entry saying the dashboard opens on 1m instead.
 */
export const OverviewDefaultTimeRangeOffList: Story = {
	args: { duration: '1s' },
	play: showDefaultTimeRange,
};

/**
 * The Overview tab's own tooltip: Cross-Panel Sync explains what syncing does
 * and links out to the docs.
 */
export const TooltipsInOverview: Story = {
	args: { tooltipsOpen: true },
	play: Overview.play,
};

/** The Publish tab of a dashboard with a public link. */
export const Publish: Story = {
	play: async ({ canvasElement }) => {
		await openSettings(canvasElement, 'Publish');
		await screen.findByText('Default time range');
	},
};

/** The Publish tab with its default time range select open. */
export const PublishTimeRangeOpen: Story = {
	play: async (context) => {
		await Publish.play?.(context);
		await userEvent.click(
			within(screen.getByRole('tabpanel')).getByRole('combobox'),
		);
		await screen.findByRole('listbox');
	},
};

/** The Publish tab of a dashboard nobody published: no link, one Publish button. */
export const PublishPrivate: Story = {
	args: { published: false },
	// The 404 an unpublished dashboard answers with is the state under test.
	parameters: { allowConsoleErrors: true },
	play: async ({ canvasElement }) => {
		await openSettings(canvasElement, 'Publish');
		await screen.findByText('This dashboard is private');
	},
};

/** The name edited and saved: the toast announcing the update, raised once the patch answers. */
export const OverviewSavedToast: Story = {
	play: async ({ canvasElement, args }) => {
		await openSettings(canvasElement);
		await userEvent.type(
			await screen.findByTestId('dashboard-name-field'),
			' (v2)',
		);
		await userEvent.click(await screen.findByTestId('save-dashboard-config'));
		if (args.dashboardPatch === 'success') {
			await expectToast('Dashboard updated');
		}
	},
};

/** Publish Dashboard on a private dashboard: the toast announcing the new link. */
export const PublishedToast: Story = {
	args: { published: false },
	// The 404 an unpublished dashboard answers with is the state under test.
	parameters: { allowConsoleErrors: true },
	play: async ({ canvasElement, args }) => {
		await openSettings(canvasElement, 'Publish');
		await clickWhenEnabled('public-dashboard-publish');
		if (args.publicWrite === 'success') {
			await expectToast('Dashboard published successfully');
		}
	},
};

/** Update Dashboard on a published dashboard: the toast confirming the new settings. */
export const PublicUpdatedToast: Story = {
	play: async ({ canvasElement, args }) => {
		await openSettings(canvasElement, 'Publish');
		await clickWhenEnabled('public-dashboard-update');
		if (args.publicWrite === 'success') {
			await expectToast('Public dashboard updated successfully');
		}
	},
};

/** Unpublish Dashboard: the toast confirming the link is gone. */
export const UnpublishedToast: Story = {
	play: async ({ canvasElement, args }) => {
		await openSettings(canvasElement, 'Publish');
		await clickWhenEnabled('public-dashboard-unpublish');
		if (args.publicWrite === 'success') {
			await expectToast('Dashboard unpublished successfully');
		}
	},
};

/** The copy button beside the public link: the toast confirming the copy. */
export const PublicUrlCopiedToast: Story = {
	play: async ({ canvasElement }) => {
		await openSettings(canvasElement, 'Publish');
		await userEvent.click(
			await screen.findByRole('button', { name: 'Copy link' }),
		);
		await expectToast('Copied public dashboard URL successfully');
	},
};
