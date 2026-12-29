import type { Meta, StoryObj } from '@storybook/react-vite';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';

import { NOTIFICATION_TEMPLATE, READ, UPDATE } from '../templateAuthz';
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
 * The edit form with one notification template permission missing at a time:
 * `read` opens the page, `update` saves it.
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

/** The page refuses to render, and the denial names `read`. */
export const NoRead: Story = {
	args: { revoked: [READ] },
	play: expectEditPageDenied,
};

/** The form is filled but read-only, and Save stays on the page, locked. */
export const NoUpdate: Story = {
	args: { revoked: [UPDATE] },
	play: expectPrefilledForm,
};

/** No template permission at all: the page is denied. */
export const NoTemplateAccess: Story = {
	args: { revoked: NOTIFICATION_TEMPLATE },
	play: expectEditPageDenied,
};
