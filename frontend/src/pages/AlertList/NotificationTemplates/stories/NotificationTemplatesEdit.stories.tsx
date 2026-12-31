import type { Meta, StoryObj } from '@storybook/react-vite';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';

import {
	type NotificationTemplatesEditArgs,
	notificationTemplatesEditMocks,
} from './NotificationTemplatesEdit.stories.mocks';
import {
	expectPrefilledForm,
	expectTemplateLoadFailed,
	expectTemplateLoading,
} from './__story_mockdata__/notificationTemplates.play';
import {
	MANAGED_TEMPLATE,
	MISSING_TEMPLATE,
} from './__story_mockdata__/notificationTemplates';

import AlertList from '../../index';

const pageStory = storyMocks(notificationTemplatesEditMocks, { layout: 'app' });

/**
 * One notification template opened for editing: the same form as New, filled
 * from the saved template. Opening it needs `read` on the template; without
 * `update` the form is read-only.
 *
 * Route: `/alerts/notification-templates/edit/:templateId`, the Template control
 * picks which.
 */
const meta = {
	title: 'Pages/Alerts/Notification Templates/Edit',
	tags: ['authz', 'play'],
	component: AlertList,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<NotificationTemplatesEditArgs>;

export default meta;

type Story = StoryObj<NotificationTemplatesEditArgs>;

/** A saved template with its name, description and body in the form. */
export const Default: Story = {
	play: expectPrefilledForm,
};

/** A default SigNoz ships: disabled, with no Save. */
export const Managed: Story = {
	args: { template: MANAGED_TEMPLATE },
	play: expectPrefilledForm,
};

/** The template while its request is in flight. */
export const Loading: Story = {
	args: { dataState: 'loading' },
	play: expectTemplateLoading,
};

/** The template's request failed: the retryable error state. */
export const LoadError: Story = {
	args: { dataState: 'error' },
	parameters: { allowConsoleErrors: true },
	play: expectTemplateLoadFailed,
};

/** An id no template has, which fails like any other load. */
export const Missing: Story = {
	args: { template: MISSING_TEMPLATE },
	parameters: { allowConsoleErrors: true },
	play: expectTemplateLoadFailed,
};
