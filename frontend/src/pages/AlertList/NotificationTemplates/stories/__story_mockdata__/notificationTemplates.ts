/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { NotificationtemplatetypesTemplateTypeDTO } from 'api/generated/services/sigNoz.schemas';
import { FeatureKeys } from 'constants/features';
import { createAppContextMock } from 'tests/fixtures/appContextMock';
import type { FeatureFlagProps } from 'types/api/features/getFeaturesFlags';
import { USER_ROLES } from 'types/roles';

import { NOTIFICATION_TEMPLATE_SEEDS } from 'mocks-server/__mockdata__/notificationTemplates';
import type { NotificationTemplate } from '../../types';

export const TEMPLATE_MAX = 12;

export const MISSING_TEMPLATE = 'missing';

export const CUSTOM_TEMPLATE = 'tpl-oncall-brief';

export const MANAGED_TEMPLATE = 'default-metrics';

export const TEMPLATE_CHOICES = [
	...NOTIFICATION_TEMPLATE_SEEDS.map(({ id }) => id),
	MISSING_TEMPLATE,
];

/** The seeds first, then numbered custom copies of them, so every row stays unique. */
export const notificationTemplates = (count: number): NotificationTemplate[] =>
	Array.from({ length: count }, (_, index) => {
		const seed =
			NOTIFICATION_TEMPLATE_SEEDS[index % NOTIFICATION_TEMPLATE_SEEDS.length];
		const round = Math.floor(index / NOTIFICATION_TEMPLATE_SEEDS.length);

		return round === 0
			? seed
			: {
					...seed,
					id: `${seed.id}-${round}`,
					name: `${seed.name} ${round + 1}`,
					type: NotificationtemplatetypesTemplateTypeDTO.custom,
					isDefault: false,
				};
	});

const { featureFlags: baseFeatureFlags } = createAppContextMock(
	USER_ROLES.ADMIN,
);

export const templateFeatureFlags: FeatureFlagProps[] = [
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
