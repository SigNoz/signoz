import type { Meta, StoryObj } from '@storybook/react-vite';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';

import { CREATE } from '../templateAuthz';
import {
	type NotificationTemplatesNewArgs,
	notificationTemplatesNewMocks,
} from '../NotificationTemplatesNew.stories.mocks';
import { expectCreatePageDenied } from '../__story_mockdata__/notificationTemplates.play';

import AlertList from '../../../index';

const pageStory = storyMocks(notificationTemplatesNewMocks, { layout: 'app' });

/**
 * The new template form without `create` on notification templates.
 *
 * Route: `/alerts/notification-templates/new`.
 */
const meta = {
	title: 'Pages/Alerts/Notification Templates/New Authz',
	tags: ['authz', 'play'],
	component: AlertList,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<NotificationTemplatesNewArgs>;

export default meta;

type Story = StoryObj<NotificationTemplatesNewArgs>;

/** The page refuses to render, and the denial names `create`. */
export const NoCreate: Story = {
	args: { revoked: [CREATE] },
	play: expectCreatePageDenied,
};
