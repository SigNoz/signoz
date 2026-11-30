import { render, screen } from 'tests/test-utils';

import { AuditOutcome } from '../../../AuditLogs.types';
import { OutcomeCell } from '../OutcomeCell';

describe('OutcomeCell', () => {
	it.each([AuditOutcome.SUCCESS, AuditOutcome.FAILURE])(
		'shows the %s outcome',
		(outcome) => {
			render(<OutcomeCell outcome={outcome} />);

			expect(screen.getByTestId('audit-logs-outcome')).toHaveTextContent(outcome);
		},
	);
});
