import { render, screen } from 'tests/test-utils';

import { AuditOutcome } from '../../../AuditLogs.types';
import { OutcomeCell } from '../OutcomeCell';

describe('OutcomeCell', () => {
	it.each([
		[AuditOutcome.SUCCESS, 'success'],
		[AuditOutcome.FAILURE, 'danger'],
	])('shows the %s outcome as a %s badge', (outcome, color) => {
		render(<OutcomeCell outcome={outcome} />);

		const badge = screen.getByTestId('audit-logs-outcome');
		expect(badge).toHaveTextContent(outcome);
		expect(badge).toHaveAttribute('data-color', color);
	});
});
