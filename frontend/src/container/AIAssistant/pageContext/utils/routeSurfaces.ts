import { KnownAssistantSurfaceDTO as Surface } from '@signozhq/noz-client';
import routes, { LIST_LICENSES, SUPPORT_ROUTE } from 'AppRoutes/routes';
import { matchRoute } from 'lib/router/matchRoute';
import { AlertListTabs } from 'pages/AlertList/types';

import {
	ALERT_SUB_TAB_SURFACES,
	ALERT_TAB_SURFACES,
	ROUTE_SURFACES,
	SETTINGS_SURFACES,
} from '../constants';
import type { AssistantScreenState, RouteKey, SurfaceLocation } from '../types';

/** Mirrors the tab the alerts page shows for `tab` and `subTab`. */
function alertListSurface({ search }: SurfaceLocation): Surface {
	const params = new URLSearchParams(search);
	const tab = params.get('tab');
	if (tab === AlertListTabs.CONFIGURATION) {
		return (
			ALERT_SUB_TAB_SURFACES.get(params.get('subTab')) ?? Surface.alertchannellist
		);
	}
	return ALERT_TAB_SURFACES.get(tab) ?? Surface.alertrulelist;
}

function settingsSurface({ pathname }: SurfaceLocation): Surface | null {
	const entry = SETTINGS_SURFACES.find(([pattern]) =>
		matchRoute(pathname, pattern, { exact: true }),
	);
	return entry?.[1] ?? null;
}

/** Routes whose surface depends on more of the URL than the route itself. */
export const URL_SURFACES: Partial<
	Record<RouteKey, (location: SurfaceLocation) => Surface | null>
> = {
	LIST_ALL_ALERT: alertListSurface,
	SETTINGS: settingsSurface,
};

const ROUTE_TABLE = [...routes, LIST_LICENSES, SUPPORT_ROUTE];

/** The route table entry the router renders at `pathname`; a nested entry also owns its sub-paths. */
export function findRouteKey(pathname: string): RouteKey | null {
	const entry = ROUTE_TABLE.find(({ path, nested }) =>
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
	if (routeKey === 'LOGS' && screen.liveMode) {
		return Surface.loglive;
	}
	const fromUrl = URL_SURFACES[routeKey];
	return fromUrl ? fromUrl(location) : (ROUTE_SURFACES[routeKey] ?? null);
}
