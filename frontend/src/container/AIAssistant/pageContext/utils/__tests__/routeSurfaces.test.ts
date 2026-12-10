import { KnownAssistantSurfaceDTO as Surface } from '@signozhq/noz-client';
import routes, { LIST_LICENSES, SUPPORT_ROUTE } from 'AppRoutes/routes';

import { ROUTE_SURFACES } from '../../constants';
import { findRouteKey, getSurface, URL_SURFACES } from '../routeSurfaces';

const TABLE = [...routes, LIST_LICENSES, SUPPORT_ROUTE];

describe('routeSurfaces', () => {
	it('names a surface, or no page, once for exactly the routes in the table', () => {
		const tableKeys = new Set(TABLE.map(({ key }) => key));
		const mappedKeys = [
			...Object.keys(ROUTE_SURFACES),
			...Object.keys(URL_SURFACES),
		];

		expect(mappedKeys.sort()).toStrictEqual([...tableKeys].sort());
	});

	it('finds its own entry for every path in the table, and none outside it', () => {
		const misses = TABLE.flatMap(({ key, path, nested }) =>
			(Array.isArray(path) ? path : [path])
				.map((pattern) => pattern.replace(/:[^/]+/g, 'id'))
				.flatMap((pathname) =>
					nested ? [pathname, `${pathname}/sub`] : [pathname],
				)
				.filter((pathname) => findRouteKey(pathname) !== key)
				.map((pathname) => `${pathname} -> ${findRouteKey(pathname)}, not ${key}`),
		);

		expect(misses).toStrictEqual([]);
		expect(findRouteKey('/')).toBeNull();
		expect(findRouteKey('/not-a-route')).toBeNull();
	});

	it('reports live logs on no screen but the logs explorer', () => {
		expect(
			getSurface({ pathname: '/traces-explorer', search: '' }, { liveMode: true }),
		).toBe(Surface.traceexplorer);
	});

	it.each([
		['', Surface.alertrulelist],
		['?tab=TriggeredAlerts', Surface.alerttriggered],
		['?tab=Configuration', Surface.alertchannellist],
		['?tab=Configuration&subTab=routing-policies', Surface.alertrouting],
		['?tab=constructor', Surface.alertrulelist],
	])('resolves the alerts list at "%s" to %s', (search, surface) => {
		expect(getSurface({ pathname: '/alerts', search }, {})).toBe(surface);
	});

	it.each([
		['/logs/logs-explorer', '', Surface.logexplorer],
		['/logs/logs-explorer', '?activeLogId=log-1', Surface.logdetail],
		['/infrastructure-monitoring/hosts', '', Surface.infrastructurehostlist],
		[
			'/infrastructure-monitoring/hosts',
			'?selectedItem=host-1',
			Surface.infrastructurehostentity,
		],
		[
			'/infrastructure-monitoring/kubernetes',
			'?category=pods',
			Surface.infrastructurekuberneteslist,
		],
		[
			'/infrastructure-monitoring/kubernetes',
			'?category=pods&selectedItem=pod-1',
			Surface.infrastructurekubernetesentity,
		],
	])('resolves %s at "%s" to %s', (pathname, search, surface) => {
		expect(getSurface({ pathname, search }, {})).toBe(surface);
	});

	it('reports live logs over an open log detail', () => {
		expect(
			getSurface(
				{ pathname: '/logs/logs-explorer', search: '?activeLogId=log-1' },
				{ liveMode: true },
			),
		).toBe(Surface.loglive);
	});

	it.each([
		['/settings', Surface.settingsworkspace],
		['/settings/roles/r1/edit', Surface.settingsroles],
		['/settings/ai-connectors', null],
		['/settings/unknown', null],
	])('resolves the settings page at %s to %s', (pathname, surface) => {
		expect(getSurface({ pathname, search: '' }, {})).toBe(surface);
	});
});
