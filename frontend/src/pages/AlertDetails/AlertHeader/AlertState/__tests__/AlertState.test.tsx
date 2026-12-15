import { RuletypesAlertStateDTO } from 'api/generated/services/sigNoz.schemas';
import { FeatureKeys } from 'constants/features';
import { featureFlagsWith, render, screen } from 'tests/test-utils';

import AlertState from '../AlertState';

const renderState = (
	state: RuletypesAlertStateDTO,
	isFlagOn: boolean,
): void => {
	render(<AlertState state={state} showLabel testId="state" />, undefined, {
		appContextOverrides: {
			featureFlags: featureFlagsWith(
				FeatureKeys.USE_NOTIFICATION_TEMPLATE,
				isFlagOn,
			),
		},
	});
};

describe('AlertState transition states', () => {
	it.each([
		[RuletypesAlertStateDTO.pending, 'Pending'],
		[RuletypesAlertStateDTO.recovering, 'Recovering'],
	])('labels %s as %s with the flag on', (state, label) => {
		renderState(state, true);

		expect(screen.getByTestId('state')).toHaveTextContent(
			new RegExp(`^\\s*${label}$`),
		);
	});

	it.each([RuletypesAlertStateDTO.pending, RuletypesAlertStateDTO.recovering])(
		'leaves %s unlabelled with the flag off',
		(state) => {
			renderState(state, false);

			expect(screen.getByTestId('state')).toHaveTextContent(/^\s*$/);
		},
	);
});
