import type { Meta, StoryObj } from '@storybook/react-vite';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';

import {
	CREATE,
	DELETE,
	LIST,
	NOTIFICATION_CHANNEL,
} from '../../../stories/channelAuthz';
import {
	type NotificationTemplatesArgs,
	notificationTemplatesMocks,
} from '../NotificationTemplates.stories.mocks';
import {
	expectCreateLocked,
	expectDeleteLocked,
	expectListDenied,
} from '../__story_mockdata__/notificationTemplates.play';

import AlertList from '../../../index';

const pageStory = storyMocks(notificationTemplatesMocks, { layout: 'app' });

/**
 * The templates list with one permission missing at a time. Templates have no
 * resource of their own yet, so they borrow the notification channel's: `list`
 * decides whether the table renders, `create` the New Template button, `delete`
 * the Delete row in each row's menu.
 *
 * Route: `/alerts?tab=Configuration&subTab=notification-templates`.
 */
const meta = {
	title: 'Pages/Alerts/Notification Templates/List Authz',
	tags: ['authz', 'play'],
	component: AlertList,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<NotificationTemplatesArgs>;

export default meta;

type Story = StoryObj<NotificationTemplatesArgs>;

/** The denial takes the place of the table, and the search goes inert. */
export const NoList: Story = {
	args: { revoked: [LIST] },
	play: expectListDenied,
};

/** The list is intact and New Template stays in the header, locked. */
export const NoCreate: Story = {
	args: { revoked: [CREATE] },
	play: expectCreateLocked,
};

/** The row menu still opens, with its Delete row locked. */
export const NoDelete: Story = {
	args: { revoked: [DELETE] },
	play: expectDeleteLocked,
};

/** No channel permission at all: no table and no way to create. */
export const NoChannelAccess: Story = {
	args: { revoked: NOTIFICATION_CHANNEL },
	play: async (context): Promise<void> => {
		await expectListDenied(context);
		await expectCreateLocked(context);
	},
};
