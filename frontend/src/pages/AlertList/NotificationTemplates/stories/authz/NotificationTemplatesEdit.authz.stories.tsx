import type { Meta, StoryObj } from '@storybook/react-vite';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';

import {
	LIST,
	NOTIFICATION_CHANNEL,
	UPDATE,
} from '../../../stories/channelAuthz';
import {
	type NotificationTemplatesEditArgs,
	notificationTemplatesEditMocks,
} from '../NotificationTemplatesEdit.stories.mocks';
import {
	expectEditPageDenied,
	expectPrefilledForm,
} from '../__story_mockdata__/notificationTemplates.play';

import AlertList from '../../../index';

const pageStory = storyMocks(notificationTemplatesEditMocks, { layout: 'app' });

/**
 * The edit form with one notification channel permission missing at a time,
 * the resource templates borrow: `list` opens the page, `update` saves it.
 *
 * Route: `/alerts/notification-templates/edit/:templateId`.
 */
const meta = {
	title: 'Pages/Alerts/Notification Templates/Edit Authz',
	tags: ['authz', 'play'],
	component: AlertList,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<NotificationTemplatesEditArgs>;

export default meta;

type Story = StoryObj<NotificationTemplatesEditArgs>;

/** The page refuses to render, and the denial names `list`. */
export const NoList: Story = {
	args: { revoked: [LIST] },
	play: expectEditPageDenied,
};

/** The form is filled, and Save stays on the page, locked. */
export const NoUpdate: Story = {
	args: { revoked: [UPDATE] },
	play: expectPrefilledForm,
};

/** No channel permission at all: the page is denied. */
export const NoChannelAccess: Story = {
	args: { revoked: NOTIFICATION_CHANNEL },
	play: expectEditPageDenied,
};
