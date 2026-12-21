/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { FeatureKeys } from 'constants/features';
import { createAppContextMock } from 'tests/fixtures/appContextMock';
import type { FeatureFlagProps } from 'types/api/features/getFeaturesFlags';
import { USER_ROLES } from 'types/roles';

import type { StoryOwnedConfig } from '@/storybook/types';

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
