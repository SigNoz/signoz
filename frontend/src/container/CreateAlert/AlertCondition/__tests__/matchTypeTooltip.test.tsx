import { FeatureKeys } from 'constants/features';
import {
	AlertThresholdMatchType,
	AlertThresholdOperator,
} from 'container/CreateAlert/context/types';
import { featureFlagsWith, render, screen } from 'tests/test-utils';

import { getMatchTypeTooltip } from '../utils';

const renderTooltip = (isFlagOn: boolean): void => {
	render(
		<>
			{getMatchTypeTooltip(
				AlertThresholdMatchType.AT_LEAST_ONCE,
				AlertThresholdOperator.IS_ABOVE,
			)}
		</>,
		undefined,
		{
			appContextOverrides: {
				featureFlags: featureFlagsWith(
					FeatureKeys.USE_NOTIFICATION_TEMPLATE,
					isFlagOn,
				),
			},
		},
	);
};

describe('match type tooltip Learn more link', () => {
	it('opens the match type docs with the flag on', () => {
		renderTooltip(true);

		expect(screen.getByTestId('match-type-learn-more')).toHaveAttribute(
			'href',
			'https://signoz.io/docs/alerts-management/metrics-based-alerts/?utm_source=product&utm_medium=alert-condition-match-type#match-type',
		);
	});

	it('opens the docs home with the flag off', () => {
		renderTooltip(false);

		expect(screen.getByTestId('match-type-learn-more')).toHaveAttribute(
			'href',
			'https://signoz.io/docs',
		);
	});
});
