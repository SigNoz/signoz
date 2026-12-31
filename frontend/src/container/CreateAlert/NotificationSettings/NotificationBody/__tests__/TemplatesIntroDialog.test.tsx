import getLocalStorageKey from 'api/browser/localstorage/get';
import setLocalStorageKey from 'api/browser/localstorage/set';
import { LOCALSTORAGE } from 'constants/localStorage';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import TemplatesIntroDialog from '../TemplatesIntroDialog';

describe('TemplatesIntroDialog', () => {
	beforeEach(() => {
		localStorage.clear();
	});

	it('explains the change on the first visit and remembers the dismissal', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<TemplatesIntroDialog />);

		await user.click(await screen.findByTestId('templates-intro-dismiss'));

		await waitFor(() =>
			expect(
				screen.queryByTestId('templates-intro-dismiss'),
			).not.toBeInTheDocument(),
		);
		expect(
			getLocalStorageKey(LOCALSTORAGE.NOTIFICATION_TEMPLATES_INTRO_SEEN),
		).toBe('true');
	});

	it('stays closed once it has been seen', () => {
		setLocalStorageKey(LOCALSTORAGE.NOTIFICATION_TEMPLATES_INTRO_SEEN, 'true');
		render(<TemplatesIntroDialog />);

		expect(
			screen.queryByTestId('templates-intro-dismiss'),
		).not.toBeInTheDocument();
	});
});
