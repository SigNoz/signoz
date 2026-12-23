import { useEffect, useState } from 'react';
import getLocalStorageApi from 'api/browser/localstorage/get';
import setLocalStorageApi from 'api/browser/localstorage/set';
import { USER_PREFERENCES } from 'constants/userPreferences';
import { useAppContext } from 'providers/App/App';

export interface UseSideNavPinReturn {
	isPinned: boolean;
	/** False on the first load in a browser, until the preferences say how wide the sidebar is. */
	isWidthKnown: boolean;
}

/**
 * The pin from the user's preferences, or the one this browser saw last until
 * they load.
 */
export function useSideNavPin(): UseSideNavPinReturn {
	const { userPreferences, isFetchingUserPreferences } = useAppContext();
	const [storedPin] = useState(() =>
		getLocalStorageApi(USER_PREFERENCES.SIDENAV_PINNED),
	);
	// A later refetch keeps the current pin.
	const [isLoaded, setIsLoaded] = useState(!isFetchingUserPreferences);
	if (!isFetchingUserPreferences && !isLoaded) {
		setIsLoaded(true);
	}

	const preference = userPreferences?.find(
		({ name }) => name === USER_PREFERENCES.SIDENAV_PINNED,
	)?.value;

	useEffect(() => {
		if (isLoaded && typeof preference === 'boolean') {
			setLocalStorageApi(USER_PREFERENCES.SIDENAV_PINNED, String(preference));
		}
	}, [isLoaded, preference]);

	return {
		isPinned: isLoaded ? preference === true : storedPin === 'true',
		isWidthKnown: isLoaded || !!storedPin,
	};
}
