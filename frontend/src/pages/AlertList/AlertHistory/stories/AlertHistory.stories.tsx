import type { Meta, StoryObj } from '@storybook/react-vite';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';

import {
	alertHistoryMocks,
	type AlertHistoryArgs,
} from './AlertHistory.stories.mocks';
import { openRowActions } from './__story_mockdata__/alertHistory.play';

import AlertList from '../../index';

const pageStory = storyMocks(alertHistoryMocks, { layout: 'app' });

/**
 * One rule's firing history: the timeline of state changes, the overall status for
 * the period, and the series contributing most to it. Gated on authz permissions.
 *
 * Route: `/alerts/history?ruleId=...`.
 */
const meta = {
	title: 'Pages/Alerts/History/Overview',
	tags: ['authz', 'play'],
	component: AlertList,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<AlertHistoryArgs>;

export default meta;

type Story = StoryObj<AlertHistoryArgs>;

/**
 * How one rule behaved over the selected window: how often it fired, how long
 * it took to resolve, what contributed most, and every state change in order.
 */
export const Default: Story = {};

/** A rule that never fired in the window: both cards say so and the table is empty. */
export const NeverTriggered: Story = {
	args: {
		triggers: 0,
		resolutionMinutes: 0,
		topContributors: 0,
		timelineEntries: 0,
		statusWindows: 0,
	},
};

/** A rule firing constantly, where the timeline pages rather than fits. */
export const Noisy: Story = {
	args: { triggers: 184, timelineEntries: 40, topContributors: 8 },
};

/**
 * A timeline row's actions on an AI traces rule: the popover's one link opens
 * the AI traces explorer.
 */
export const AITracesRowActions: Story = {
	args: { relatedExplorer: 'ai-traces' },
	play: openRowActions,
};

/**
 * A timeline row's actions on a logs rule over the audit source: the popover's
 * one link opens the audit logs page.
 */
export const AuditLogsRowActions: Story = {
	args: { relatedExplorer: 'audit-logs' },
	play: openRowActions,
};

/**
 * With `use_notification_template` on: the rule's current state and when it
 * last fired under the header, and the name and labels locked on this tab.
 */
export const NotificationTemplate: Story = {
	args: { notificationTemplate: true },
};

/**
 * A picked start and end rather than a relative time, flag on: the graph title
 * and the change labels name the range by its length.
 */
export const CustomRange: Story = {
	args: { notificationTemplate: true, range: 'custom-2d' },
};

/** A rule that fired but never resolved, flag on: the resolution card says so. */
export const NeverFullyResolved: Story = {
	args: { notificationTemplate: true, resolutionMinutes: 0 },
};
