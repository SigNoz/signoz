import { screen, userEvent } from 'tests/test-utils';

/** Pastes the label into the search and presses Enter: jsdom drops a click on a Combobox row. */
export const selectRegion = async (
	user: ReturnType<typeof userEvent.setup>,
	testId: string,
	label: string,
): Promise<void> => {
	await user.click(await screen.findByTestId(testId));
	await user.click(await screen.findByTestId(`${testId}-search`));
	await user.paste(label);
	await user.keyboard('{Enter}');
};
