import getLocalStorageApi from 'api/browser/localstorage/get';
import setLocalStorageApi from 'api/browser/localstorage/set';
import { LOCALSTORAGE } from 'constants/localStorage';
import ROUTES from 'constants/routes';
import { getCurrentLocation } from 'lib/router/navigation';

import { Logout } from './utils';

/**
 * Logs out and has the next login return to the current page. Requests that fail
 * together each call this, some after the app has already left that page.
 */
export function expireSession(): Promise<void> {
	const { pathname, search } = getCurrentLocation();
	const hasLeftPage =
		getLocalStorageApi(LOCALSTORAGE.IS_LOGGED_IN) !== 'true' ||
		pathname === ROUTES.LOGIN ||
		pathname === ROUTES.SOMETHING_WENT_WRONG;

	if (!hasLeftPage) {
		setLocalStorageApi(
			LOCALSTORAGE.UNAUTHENTICATED_ROUTE_HIT,
			`${pathname}${search}`,
		);
	}

	return Logout();
}
