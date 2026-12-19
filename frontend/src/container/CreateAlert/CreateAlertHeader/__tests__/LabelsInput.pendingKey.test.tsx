import { FeatureKeys } from 'constants/features';
import {
	featureFlagsWith,
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import LabelsInput from '../LabelsInput';

const renderAndEnterKey = async (
	isFlagOn: boolean,
): Promise<ReturnType<typeof userEvent.setup>> => {
	const user = userEvent.setup(NO_DELAY_USER_EVENT);
	render(
		<LabelsInput
			labels={{}}
			onLabelsChange={jest.fn()}
			validateLabelsKey={(): null => null}
		/>,
		undefined,
		{
			appContextOverrides: {
				featureFlags: featureFlagsWith(
					FeatureKeys.USE_NOTIFICATION_TEMPLATE,
					isFlagOn,
				),
			},
		},
	);
	await user.click(screen.getByTestId('alert-add-label-button'));
	await user.type(screen.getByTestId('alert-add-label-input'), 'env{Enter}');
	return user;
};

describe('LabelsInput pending key', () => {
	it('shows the entered key while the value is typed with the flag on', async () => {
		await renderAndEnterKey(true);

		expect(screen.getByTestId('alert-add-label-pending-key')).toHaveTextContent(
			/^env:$/,
		);
		expect(screen.getByTestId('alert-add-label-input')).toHaveValue('');
	});

	it('goes back to the key, kept, on Backspace in an empty value with the flag on', async () => {
		const user = await renderAndEnterKey(true);

		await user.keyboard('{Backspace}');

		expect(
			screen.queryByTestId('alert-add-label-pending-key'),
		).not.toBeInTheDocument();
		expect(screen.getByTestId('alert-add-label-input')).toHaveValue('env');
	});

	it('shows no pending key with the flag off', async () => {
		await renderAndEnterKey(false);

		expect(
			screen.queryByTestId('alert-add-label-pending-key'),
		).not.toBeInTheDocument();
		expect(screen.getByTestId('alert-add-label-input')).toHaveValue('');
	});
});
