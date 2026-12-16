import { KnownAssistantSurfaceDTO as Surface } from '@signozhq/noz-client';
import { ALL_ROUTES } from 'AppRoutes/routes';
import ROUTES from 'constants/routes';
import { matchRoute } from 'lib/router/matchRoute';

import { ROUTE_SURFACES } from '../../constants';
import type {
	AssistantScreenState,
	RouteKey,
	SurfaceLocation,
	UrlSurfaceRouteKey,
} from '../../types';
import { URL_SURFACES } from './constants';

function isUrlSurfaceRouteKey(key: RouteKey): key is UrlSurfaceRouteKey {
	return Object.hasOwn(URL_SURFACES, key);
}

/** The route table entry the router renders at `pathname`; a nested entry also owns its sub-paths. `/` renders Home. */
export function findRouteKey(pathname: string): RouteKey | null {
	if (pathname === ROUTES.HOME_PAGE) {
		return 'HOME';
	}
	const entry = ALL_ROUTES.find(({ path, nested }) =>
		(Array.isArray(path) ? path : [path]).some((pattern) =>
			matchRoute(pathname, pattern, { exact: !nested }),
		),
	);
	return entry?.key ?? null;
}

export function getSurface(
	location: SurfaceLocation,
	screen: AssistantScreenState,
): Surface | null {
	const routeKey = findRouteKey(location.pathname);
	if (!routeKey) {
		return null;
	}
	if (routeKey === 'LOGS' && screen.isLiveMode) {
		return Surface.loglive;
	}
	return isUrlSurfaceRouteKey(routeKey)
		? URL_SURFACES[routeKey](location)
		: (ROUTE_SURFACES[routeKey] ?? null);
}
