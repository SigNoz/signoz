import { useEffect } from 'react';
import { useAppPathname } from 'lib/router/useAppPathname';
import { isSavingData } from 'utils/isSavingData';

import { NEXT_ROUTES } from './nextRoutes';
import { runBackgroundPreload } from './runBackgroundPreload';

const IDLE_TIMEOUT_MS = 5000;

/** While a list page is idle, downloads the page its rows open. */
export function usePreloadNextRoute(): void {
	const pathname = useAppPathname();
	const nextRoute = NEXT_ROUTES[pathname];

	useEffect(() => {
		// Safari has no requestIdleCallback.
		if (!nextRoute || !('requestIdleCallback' in window) || isSavingData()) {
			return undefined;
		}
		const handle = window.requestIdleCallback(
			() => void runBackgroundPreload(nextRoute),
			{
				timeout: IDLE_TIMEOUT_MS,
			},
		);
		return (): void => window.cancelIdleCallback(handle);
	}, [nextRoute]);
}
