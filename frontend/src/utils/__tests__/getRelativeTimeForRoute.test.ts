import ROUTES from 'constants/routes';

import {
	getRelativeTimeForRoute,
	persistTimeDurationForRoute,
} from '../metricsTimeStorageUtils';

describe('getRelativeTimeForRoute', () => {
	afterEach(() => {
		localStorage.clear();
	});

	it('returns the default range of a route never visited', () => {
		expect(getRelativeTimeForRoute(ROUTES.APPLICATION)).toBe('30m');
	});

	it('returns the range last picked on the route', () => {
		persistTimeDurationForRoute(ROUTES.APPLICATION, '6h');

		expect(getRelativeTimeForRoute(ROUTES.APPLICATION)).toBe('6h');
	});

	it('returns nothing after a custom range', () => {
		persistTimeDurationForRoute(
			ROUTES.APPLICATION,
			JSON.stringify({ startTime: 1, endTime: 2 }),
		);

		expect(getRelativeTimeForRoute(ROUTES.APPLICATION)).toBeUndefined();
	});
});
