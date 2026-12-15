/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { FeatureKeys } from 'constants/features';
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
			'Turns on notification templates, which hides the fields a template now owns (Slack title and text, PagerDuty description, …).',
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

/** The control each template field renders, per kind. */
const TEMPLATE_FIELD_TEST_IDS: Record<ChannelType, readonly string[]> = {
	slack: ['title-textarea', 'description-textarea'],
	webhook: [],
	email: [],
	pagerduty: ['pager-description-textarea'],
	opsgenie: ['opsgenie-message-textarea', 'opsgenie-description-textarea'],
	msteams: ['title-textarea', 'description-textarea'],
	googlechat: ['title-textarea', 'description-textarea'],
	jira: ['jira-description-textarea'],
	jsmops: ['jsmops-message-textarea', 'jsmops-description-textarea'],
	incidentio: ['incidentio-title-textarea', 'incidentio-description-textarea'],
	telegram: ['telegram-title-textarea', 'telegram-message-textarea'],
};

export const templateFieldTestIdsFor = (kind: ChannelType): readonly string[] =>
	TEMPLATE_FIELD_TEST_IDS[kind];
