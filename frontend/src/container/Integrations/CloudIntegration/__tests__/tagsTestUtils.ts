import { screen, userEvent } from 'tests/test-utils';

/** Opens a tags combobox and adds each tag the way a user does: paste, then Enter. */
export const addTags = async (
	user: ReturnType<typeof userEvent.setup>,
	testId: string,
	tags: string[],
): Promise<void> => {
	await user.click(screen.getByTestId(testId));
	await user.click(await screen.findByTestId(`${testId}-search`));
	for (const tag of tags) {
		// eslint-disable-next-line no-await-in-loop
		await user.paste(tag);
		// eslint-disable-next-line no-await-in-loop
		await user.keyboard('{Enter}');
	}
};
