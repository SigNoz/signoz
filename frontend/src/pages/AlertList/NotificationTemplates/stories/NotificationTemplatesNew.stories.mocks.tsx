/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import ROUTES from 'constants/routes';

import { defineStoryMocks } from '@/storybook/controls/defineStoryMocks';
import { grantsAll } from '@/storybook/access/access';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import { TEMPLATE_CREATE_CHECKS } from '../constants';
import { resetMockNotificationTemplates } from 'mocks-server/__mockdata__/notificationTemplates';
import { templateFeatureFlags } from './__story_mockdata__/notificationTemplates';

/** Saving writes to the in-memory backend, so there is no request to mock. */
export const notificationTemplatesNewMocks = defineStoryMocks({
	controls: {},
	effect: () => {
		resetMockNotificationTemplates();
	},
	config: () => ({
		route: ROUTES.NOTIFICATION_TEMPLATES_NEW,
		appContext: { featureFlags: templateFeatureFlags },
	}),
});

export type NotificationTemplatesNewArgs = PageStoryArgs<
	typeof notificationTemplatesNewMocks
>;

export const canCreate = (args: NotificationTemplatesNewArgs): boolean =>
	args.authzState === 'error' || grantsAll(args, ...TEMPLATE_CREATE_CHECKS);
