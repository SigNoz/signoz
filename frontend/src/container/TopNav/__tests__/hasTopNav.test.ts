import ROUTES from 'constants/routes';

import { hasTopNav } from '../hasTopNav';

describe('hasTopNav', () => {
	it('is true on a page that takes its range from the top nav', () => {
		expect(hasTopNav(ROUTES.APPLICATION)).toBe(true);
	});

	it('is false on a page with a header of its own', () => {
		expect(hasTopNav(ROUTES.ALL_DASHBOARD)).toBe(false);
	});
});
