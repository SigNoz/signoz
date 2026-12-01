import { render, screen } from 'tests/test-utils';

import { TimeCell } from '../TimeCell';

describe('TimeCell', () => {
	it('shows the time in the format of the Logs table', () => {
		render(<TimeCell date="2023-11-14T22:13:20.123Z" />);

		expect(
			screen.getByText(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.123$/),
		).toBeInTheDocument();
	});
});
