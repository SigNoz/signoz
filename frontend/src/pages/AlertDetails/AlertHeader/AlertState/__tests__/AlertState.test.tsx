import { RuletypesAlertStateDTO } from 'api/generated/services/sigNoz.schemas';
import { render, screen } from 'tests/test-utils';

import AlertState from '../AlertState';

describe('AlertState transition states', () => {
	it.each([
		[RuletypesAlertStateDTO.pending, 'Pending'],
		[RuletypesAlertStateDTO.recovering, 'Recovering'],
	])('labels %s as %s', (state, label) => {
		render(<AlertState state={state} showLabel testId="state" />);

		expect(screen.getByTestId('state')).toHaveTextContent(
			new RegExp(`^\\s*${label}$`),
		);
	});
});
