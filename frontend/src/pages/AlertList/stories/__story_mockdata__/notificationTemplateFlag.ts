/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { FeatureKeys } from 'constants/features';
import { TEMPLATE_FIELDS } from 'container/CreateAlertChannels/channelConfig';
import { createAppContextMock } from 'tests/fixtures/appContextMock';
import type { FeatureFlagProps } from 'types/api/features/getFeaturesFlags';
import { USER_ROLES } from 'types/roles';

import { toggleControl } from '@/storybook/controls/controls';
import type { StoryOwnedConfig } from '@/storybook/types';

import type { ChannelType } from './alerts';

export const notificationTemplateControl = toggleControl(
	'use_notification_template',
	{
		group: 'Channel · flags',
		description:
			'Turns on notification templates, which lock the fields a template now owns (Slack title and text, PagerDuty description, …).',
		value: false,
	},
);

const { featureFlags: baseFeatureFlags } = createAppContextMock(
	USER_ROLES.ADMIN,
);

const FLAGS_WITH_TEMPLATES: FeatureFlagProps[] = [
	...(baseFeatureFlags ?? []).filter(
		(flag) => flag.name !== FeatureKeys.USE_NOTIFICATION_TEMPLATE,
	),
	{
		name: FeatureKeys.USE_NOTIFICATION_TEMPLATE,
		active: true,
		usage: 0,
		usage_limit: -1,
		route: '',
	},
];

/** Off leaves the shell's own flags alone. */
export const notificationTemplateConfig = (
	enabled: boolean,
): Partial<StoryOwnedConfig> =>
	enabled ? { appContext: { featureFlags: FLAGS_WITH_TEMPLATES } } : {};

export const templateFieldsFor = (kind: ChannelType): readonly string[] =>
	TEMPLATE_FIELDS[kind];
