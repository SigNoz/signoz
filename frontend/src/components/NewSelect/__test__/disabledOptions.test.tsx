import { VirtuosoMockContext } from 'react-virtuoso';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import { CustomMultiSelect, CustomSelect } from '../index';

const OPTIONS = [
	{ label: 'Checkout', value: 'checkout' },
	{ label: 'Legacy billing', value: 'legacy-billing', disabled: true },
];

describe('disabled options', () => {
	it('cannot be picked in a single select', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onChange = jest.fn();
		render(<CustomSelect options={OPTIONS} onChange={onChange} />);

		await user.click(screen.getByRole('combobox'));
		await user.click(screen.getByTestId('option-item-legacy-billing'));

		expect(onChange).not.toHaveBeenCalled();
		expect(screen.getByRole('combobox')).toHaveAttribute('aria-expanded', 'true');
	});

	it('cannot be picked in a multi-select', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onChange = jest.fn();
		render(
			<VirtuosoMockContext.Provider
				value={{ viewportHeight: 300, itemHeight: 40 }}
			>
				<CustomMultiSelect options={OPTIONS} onChange={onChange} />
			</VirtuosoMockContext.Provider>,
		);

		await user.click(screen.getByRole('combobox'));
		await user.click(screen.getByTestId('option-item-legacy-billing'));

		expect(onChange).not.toHaveBeenCalled();
	});
});
