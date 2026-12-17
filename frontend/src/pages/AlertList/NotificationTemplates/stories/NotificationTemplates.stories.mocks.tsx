/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { countControl } from '@/storybook/controls/controls';
import { defineStoryMocks } from '@/storybook/controls/defineStoryMocks';
import { grantsAll } from '@/storybook/access/access';
import { appShellMocks } from '@/storybook/globals/appShellMocks';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import {
	NOTIFICATION_TEMPLATES_LIST_ROUTE,
	TEMPLATE_CREATE_CHECKS,
	TEMPLATE_DELETE_CHECKS,
	TEMPLATE_LIST_CHECKS,
	TEMPLATE_UPDATE_CHECKS,
} from '../constants';
import {
	NOTIFICATION_TEMPLATE_SEEDS,
	resetMockNotificationTemplates,
} from '../mocks';
import type { NotificationTemplate } from '../types';
import {
	notificationTemplates,
	TEMPLATE_MAX,
	templateFeatureFlags,
} from './__story_mockdata__/notificationTemplates';

const LIST = 'Templates · list';

/**
 * There is no templates endpoint yet: the page reads an in-memory backend, so
 * the controls seed that module rather than answer a request. `dataState` is
 * the global Data control, read here so loading and failed reach it too.
 */
export const notificationTemplatesMocks = defineStoryMocks({
	controls: {
		templates: countControl('Notification templates', {
			group: LIST,
			value: NOTIFICATION_TEMPLATE_SEEDS.length,
			max: TEMPLATE_MAX,
		}),
		dataState: appShellMocks.controls.dataState,
	},
	effect: ({ templates, dataState }) => {
		resetMockNotificationTemplates(notificationTemplates(templates), dataState);
	},
	config: () => ({
		route: NOTIFICATION_TEMPLATES_LIST_ROUTE,
		appContext: { featureFlags: templateFeatureFlags },
	}),
});

export type NotificationTemplatesArgs = PageStoryArgs<
	typeof notificationTemplatesMocks
>;

export const canList = (args: NotificationTemplatesArgs): boolean =>
	args.authzState === 'error' || grantsAll(args, ...TEMPLATE_LIST_CHECKS);

/** `AuthZButton` leaves New Template enabled when the check itself fails. */
export const canCreate = (args: NotificationTemplatesArgs): boolean =>
	args.authzState === 'error' || grantsAll(args, ...TEMPLATE_CREATE_CHECKS);

/** The Edit row stays enabled when the check itself fails. */
export const canUpdate = (args: NotificationTemplatesArgs): boolean =>
	args.authzState === 'error' || grantsAll(args, ...TEMPLATE_UPDATE_CHECKS);

/** The Delete row stays enabled when the check itself fails. */
export const canDelete = (args: NotificationTemplatesArgs): boolean =>
	args.authzState === 'error' || grantsAll(args, ...TEMPLATE_DELETE_CHECKS);

/** Managed templates have no Delete, so delete plays target a custom one. */
export const firstCustomTemplate = (
	args: NotificationTemplatesArgs,
): NotificationTemplate | undefined =>
	listedTemplates(args).find(({ type }) => type === 'custom');

export const listedTemplates = (
	args: NotificationTemplatesArgs,
): NotificationTemplate[] =>
	args.dataState === 'loaded' && canList(args)
		? notificationTemplates(args.templates)
		: [];
