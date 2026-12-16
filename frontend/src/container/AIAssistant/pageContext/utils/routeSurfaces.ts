import { KnownAssistantSurfaceDTO as Surface } from '@signozhq/noz-client';
import { ALL_ROUTES } from 'AppRoutes/routes';
import { QueryParams } from 'constants/query';
import ROUTES from 'constants/routes';
import { INFRA_MONITORING_K8S_PARAMS_KEYS } from 'container/InfraMonitoringK8sV2/constants';
import { matchRoute } from 'lib/router/matchRoute';
import { AlertListTabs } from 'pages/AlertList/types';

import {
	ALERT_SUB_TAB_SURFACES,
	ALERT_TAB_SURFACES,
	ROUTE_SURFACES,
	SETTINGS_SURFACES,
} from '../constants';
import type {
	AssistantScreenState,
	RouteKey,
	SurfaceLocation,
	UrlSurfaceRouteKey,
} from '../types';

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

/** A detail drawer the URL keeps open moves the page to the drawer's entity. */
function drawerSurface(
	param: string,
	open: Surface,
	closed: Surface,
): (location: SurfaceLocation) => Surface {
	return ({ search }) =>
		new URLSearchParams(search).get(param) ? open : closed;
}

export const URL_SURFACES: Record<
	UrlSurfaceRouteKey,
	(location: SurfaceLocation) => Surface | null
> = {
	LIST_ALL_ALERT: alertListSurface,
	SETTINGS: settingsSurface,
	LOGS: drawerSurface(
		QueryParams.activeLogId,
		Surface.logdetail,
		Surface.logexplorer,
	),
	INFRASTRUCTURE_MONITORING_HOSTS: drawerSurface(
		INFRA_MONITORING_K8S_PARAMS_KEYS.SELECTED_ITEM,
		Surface.infrastructurehostentity,
		Surface.infrastructurehostlist,
	),
	INFRASTRUCTURE_MONITORING_KUBERNETES: drawerSurface(
		INFRA_MONITORING_K8S_PARAMS_KEYS.SELECTED_ITEM,
		Surface.infrastructurekubernetesentity,
		Surface.infrastructurekuberneteslist,
	),
};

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
