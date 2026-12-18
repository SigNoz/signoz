/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { grantsAll } from '@/storybook/access/access';
import { choiceControl } from '@/storybook/controls/controls';
import { defineStoryMocks } from '@/storybook/controls/defineStoryMocks';
import { appShellMocks } from '@/storybook/globals/appShellMocks';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import { templateReadChecks, templateUpdateChecks } from '../constants';
import {
	NOTIFICATION_TEMPLATE_SEEDS,
	resetMockNotificationTemplates,
} from 'mocks-server/__mockdata__/notificationTemplates';
import type { NotificationTemplate } from '../types';
import { templateEditPath } from '../utils';
import {
	CUSTOM_TEMPLATE,
	MISSING_TEMPLATE,
	TEMPLATE_CHOICES,
	templateFeatureFlags,
} from './__story_mockdata__/notificationTemplates';

/** Like the list, the page reads the msw store, so the controls seed it. */
export const notificationTemplatesEditMocks = defineStoryMocks({
	controls: {
		template: choiceControl('Template', {
			group: 'Template · edit',
			description:
				'The template the route opens. `missing` is an id the backend does not have.',
			options: TEMPLATE_CHOICES,
			value: CUSTOM_TEMPLATE,
		}),
		dataState: appShellMocks.controls.dataState,
	},
	effect: ({ dataState }) => {
		resetMockNotificationTemplates(NOTIFICATION_TEMPLATE_SEEDS, dataState);
	},
	config: ({ template }) => ({
		route: templateEditPath(template),
		appContext: { featureFlags: templateFeatureFlags },
	}),
});

export type NotificationTemplatesEditArgs = PageStoryArgs<
	typeof notificationTemplatesEditMocks
>;

export const canListTemplate = (args: NotificationTemplatesEditArgs): boolean =>
	args.authzState === 'error' ||
	grantsAll(args, ...templateReadChecks(args.template));

/** `AuthZButton` leaves Save enabled when the check itself fails. */
export const canUpdateTemplate = (
	args: NotificationTemplatesEditArgs,
): boolean =>
	args.authzState === 'error' ||
	grantsAll(args, ...templateUpdateChecks(args.template));

export const editedTemplate = (
	args: NotificationTemplatesEditArgs,
): NotificationTemplate | undefined =>
	args.template === MISSING_TEMPLATE
		? undefined
		: NOTIFICATION_TEMPLATE_SEEDS.find(({ id }) => id === args.template);
