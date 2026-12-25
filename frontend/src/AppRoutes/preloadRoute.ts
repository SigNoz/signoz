import ROUTES from 'constants/routes';
import { matchRoute } from 'lib/router/matchRoute';

import { ROUTE_DATA_PREFETCH } from './routeDataPrefetch';
import { ALL_ROUTES } from './routes';
import { TAB_PRELOADS } from './tabPreloads';

/**
 * Downloads what a path runs, its page, open tab and data prefetch, before
 * anything navigates there. Takes an app path, with or without a query, or a route pattern.
 */
export async function preloadRoute(path: string): Promise<void> {
	if (!path.startsWith('/')) {
		return;
	}
	const [pathname] = path.split('?');
	const target = pathname === '/' ? ROUTES.HOME : pathname;

	const matches = ALL_ROUTES.filter(({ path: patterns, nested }) =>
		[patterns]
			.flat()
			.some((pattern) => matchRoute(target, pattern, { exact: !nested }) !== null),
	);
	await Promise.all([
		ROUTE_DATA_PREFETCH[target]?.(),
		...matches.flatMap(({ component, key }) => [
			component.preload?.() ?? Promise.resolve(),
			TAB_PRELOADS[key]?.preload() ?? Promise.resolve(),
		]),
	]);
}
