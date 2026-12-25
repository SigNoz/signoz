import ROUTES from 'constants/routes';
import { getCurrentLocation } from 'lib/router/navigation';
import { render } from 'tests/test-utils';

import { UserErrorRedirect } from '../UserErrorRedirect';

describe('UserErrorRedirect', () => {
	it('sends any page to the error page', () => {
		render(<UserErrorRedirect />, undefined, {
			initialRoute: ROUTES.APPLICATION,
		});

		expect(getCurrentLocation().pathname).toBe(ROUTES.SOMETHING_WENT_WRONG);
	});
});
