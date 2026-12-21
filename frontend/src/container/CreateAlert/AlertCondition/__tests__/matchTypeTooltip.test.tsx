import {
	AlertThresholdMatchType,
	AlertThresholdOperator,
} from 'container/CreateAlert/context/types';
import { render, screen } from 'tests/test-utils';

import { getMatchTypeTooltip } from '../utils';

describe('match type tooltip Learn more link', () => {
	it('opens the match type docs', () => {
		render(
			<>
				{getMatchTypeTooltip(
					AlertThresholdMatchType.AT_LEAST_ONCE,
					AlertThresholdOperator.IS_ABOVE,
				)}
			</>,
		);

		expect(screen.getByTestId('match-type-learn-more')).toHaveAttribute(
			'href',
			'https://signoz.io/docs/alerts-management/metrics-based-alerts/?utm_source=product&utm_medium=alert-condition-match-type#match-type',
		);
	});
});
