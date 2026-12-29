import type { Meta, StoryObj } from '@storybook/react-vite';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';

import {
	type NotificationTemplatesArgs,
	notificationTemplatesMocks,
} from './NotificationTemplates.stories.mocks';
import {
	deleteTemplate,
	openActionsMenu,
	searchByName,
	searchWithoutMatch,
} from './__story_mockdata__/notificationTemplates.play';

import AlertList from '../../index';

const pageStory = storyMocks(notificationTemplatesMocks, { layout: 'app' });

/**
 * Notification templates: the reusable title and body an alert notification is
 * rendered with. Behind the `use_notification_template` flag, and read from an
 * in-memory backend until the API lands.
 *
 * Route: `/alerts?tab=Configuration&subTab=notification-templates`.
 */
const meta = {
	title: 'Pages/Alerts/Notification Templates/List',
	tags: ['authz', 'play'],
	component: AlertList,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<NotificationTemplatesArgs>;

export default meta;

type Story = StoryObj<NotificationTemplatesArgs>;

/** Every template with its signal and description. */
export const Default: Story = {};

/** A workspace with no templates yet. */
export const Empty: Story = {
	args: { templates: 0 },
};

/** The list while its request is in flight. */
export const Loading: Story = {
	args: { dataState: 'loading' },
};

/** The list's retryable request-error branch. */
export const LoadError: Story = {
	args: { dataState: 'error' },
	parameters: { allowConsoleErrors: true },
};

/** Typing part of a name narrows the table to the templates that match. */
export const Search: Story = {
	play: searchByName,
};

/** A search that matches no template. */
export const NoResults: Story = {
	play: searchWithoutMatch,
};

/** A row's actions menu: Edit, Open in New Tab, Copy Link and Delete. */
export const ActionsMenu: Story = {
	play: openActionsMenu,
};

/** Confirming Delete from a row's menu takes the template out of the table. */
export const Delete: Story = {
	play: deleteTemplate,
};
