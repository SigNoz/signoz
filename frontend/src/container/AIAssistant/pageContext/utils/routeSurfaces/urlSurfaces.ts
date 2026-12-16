import { KnownAssistantSurfaceDTO as Surface } from '@signozhq/noz-client';
import { matchRoute } from 'lib/router/matchRoute';
import { AlertListTabs } from 'pages/AlertList/types';

import {
	ALERT_SUB_TAB_SURFACES,
	ALERT_TAB_SURFACES,
	SETTINGS_SURFACES,
} from '../../constants';
import type { SurfaceLocation } from '../../types';

/** Mirrors the tab the alerts page shows for `tab` and `subTab`. */
export function alertListSurface({ search }: SurfaceLocation): Surface {
	const params = new URLSearchParams(search);
	const tab = params.get('tab');
	if (tab === AlertListTabs.CONFIGURATION) {
		return (
			ALERT_SUB_TAB_SURFACES.get(params.get('subTab')) ?? Surface.alertchannellist
		);
	}
	return ALERT_TAB_SURFACES.get(tab) ?? Surface.alertrulelist;
}

export function settingsSurface({ pathname }: SurfaceLocation): Surface | null {
	const entry = SETTINGS_SURFACES.find(([pattern]) =>
		matchRoute(pathname, pattern, { exact: true }),
	);
	return entry?.[1] ?? null;
}

/** A detail drawer the URL keeps open moves the page to the drawer's entity. */
export function drawerSurface(
	param: string,
	open: Surface,
	closed: Surface,
): (location: SurfaceLocation) => Surface {
	return ({ search }) =>
		new URLSearchParams(search).get(param) ? open : closed;
}
