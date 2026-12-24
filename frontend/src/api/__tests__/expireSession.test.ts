import getLocalStorageApi from 'api/browser/localstorage/get';
import setLocalStorageApi from 'api/browser/localstorage/set';
import { LOCALSTORAGE } from 'constants/localStorage';
import ROUTES from 'constants/routes';
import { attachTestRouter, resetTestRoute } from 'tests/router-utils';

import { expireSession } from '../expireSession';
import { Logout } from '../utils';

jest.mock('../utils', () => ({ Logout: jest.fn() }));

const CONSENT_ROUTE = `${ROUTES.OAUTH_CONSENT}?req=some-auth-request`;

const savedRoute = (): string | null =>
	getLocalStorageApi(LOCALSTORAGE.UNAUTHENTICATED_ROUTE_HIT);

describe('expireSession', () => {
	let release: () => void;

	const openAt = (route: string): void => {
		({ release } = attachTestRouter(route));
	};

	beforeEach(() => {
		jest.mocked(Logout).mockReset().mockResolvedValue(undefined);
		setLocalStorageApi(LOCALSTORAGE.IS_LOGGED_IN, 'true');
		setLocalStorageApi(LOCALSTORAGE.UNAUTHENTICATED_ROUTE_HIT, '');
	});

	afterEach(() => {
		release();
		resetTestRoute();
		localStorage.clear();
	});

	it('saves the current page with its query string, then logs out', async () => {
		openAt(CONSENT_ROUTE);

		await expireSession();

		expect(savedRoute()).toBe(CONSENT_ROUTE);
		expect(Logout).toHaveBeenCalledTimes(1);
	});

	it.each([ROUTES.LOGIN, ROUTES.SOMETHING_WENT_WRONG])(
		'keeps the saved page when a late request fails on %s',
		async (route) => {
			setLocalStorageApi(LOCALSTORAGE.UNAUTHENTICATED_ROUTE_HIT, CONSENT_ROUTE);
			openAt(route);

			await expireSession();

			expect(savedRoute()).toBe(CONSENT_ROUTE);
			expect(Logout).toHaveBeenCalledTimes(1);
		},
	);

	it('saves nothing once the user is logged out', async () => {
		setLocalStorageApi(LOCALSTORAGE.IS_LOGGED_IN, 'false');
		openAt(ROUTES.HOME);

		await expireSession();

		expect(savedRoute()).toBe('');
	});
});
