import { render, screen, userEvent } from 'tests/test-utils';

import { FilterExpandButton } from '../FilterExpandButton';

describe('FilterExpandButton', () => {
	it('calls onClick when pressed', async () => {
		const user = userEvent.setup();
		const onClick = jest.fn();
		render(<FilterExpandButton onClick={onClick} />);

		await user.click(screen.getByTestId('audit-logs-expand-filters-btn'));

		expect(onClick).toHaveBeenCalledTimes(1);
	});
});
