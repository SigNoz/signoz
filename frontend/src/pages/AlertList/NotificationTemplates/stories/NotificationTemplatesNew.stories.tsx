import type { Meta, StoryObj } from '@storybook/react-vite';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';

import {
	type NotificationTemplatesNewArgs,
	notificationTemplatesNewMocks,
} from './NotificationTemplatesNew.stories.mocks';
import { saveWithoutName } from './__story_mockdata__/notificationTemplates.play';

import AlertList from '../../index';

const pageStory = storyMocks(notificationTemplatesNewMocks, { layout: 'app' });

/**
 * The new template form: a name, the notification title, and a Markdown body
 * that takes alert template variables such as `{{ .Labels.alertname }}`.
 *
 * Route: `/alerts/notification-templates/new`.
 */
const meta = {
	title: 'Pages/Alerts/Notification Templates/New',
	tags: ['authz', 'play'],
	component: AlertList,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<NotificationTemplatesNewArgs>;

export default meta;

type Story = StoryObj<NotificationTemplatesNewArgs>;

/** An empty template, ready to fill in. */
export const Default: Story = {};

/** Saving without a name flags the field rather than creating anything. */
export const NameRequired: Story = {
	play: saveWithoutName,
};
