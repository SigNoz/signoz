import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import LabelsInput from '../LabelsInput';

const renderAndEnterKey = async (): Promise<
	ReturnType<typeof userEvent.setup>
> => {
	const user = userEvent.setup(NO_DELAY_USER_EVENT);
	render(
		<LabelsInput
			labels={{}}
			onLabelsChange={jest.fn()}
			validateLabelsKey={(): null => null}
		/>,
	);
	await user.click(screen.getByTestId('alert-add-label-button'));
	await user.type(screen.getByTestId('alert-add-label-input'), 'env{Enter}');
	return user;
};

describe('LabelsInput pending key', () => {
	it('shows the entered key while the value is typed', async () => {
		await renderAndEnterKey();

		expect(screen.getByTestId('alert-add-label-pending-key')).toHaveTextContent(
			/^env:$/,
		);
		expect(screen.getByTestId('alert-add-label-input')).toHaveValue('');
	});

	it('goes back to the key, kept, on Backspace in an empty value', async () => {
		const user = await renderAndEnterKey();

		await user.keyboard('{Backspace}');

		expect(
			screen.queryByTestId('alert-add-label-pending-key'),
		).not.toBeInTheDocument();
		expect(screen.getByTestId('alert-add-label-input')).toHaveValue('env');
	});
});
