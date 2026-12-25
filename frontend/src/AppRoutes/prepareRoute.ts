import type { QueryClient } from '@tanstack/react-query';
import { fetchIsGranted } from 'lib/authz/hooks/useAuthZ/fetchIsGranted';

import { preloadRoute } from './preloadRoute';
import { ROUTE_DATA_PERMISSIONS } from './routeDataPrefetch';

const MAX_WAIT_MS = 300;

/**
 * Settles once a page can draw its content on mount, or after `MAX_WAIT_MS`, so
 * that a slow network still gets the page and its loading state. At once for a
 * page that is already loaded.
 */
export async function prepareRoute(
	queryClient: QueryClient,
	path: string,
): Promise<void> {
	const permissions = ROUTE_DATA_PERMISSIONS[path];
	let timer = 0;

	await Promise.race([
		Promise.allSettled([
			preloadRoute(path),
			permissions && fetchIsGranted(queryClient, permissions),
		]),
		new Promise((resolve) => {
			timer = window.setTimeout(resolve, MAX_WAIT_MS);
		}),
	]);
	window.clearTimeout(timer);
}
