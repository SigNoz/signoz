import ROUTES from 'constants/routes';
import { matchRoute } from 'lib/router/matchRoute';

import { routesToDisable, routesToSkip } from './DateTimeSelectionV2/constants';

const ROUTES_WITHOUT_TOP_NAV: string[] = [
	...routesToSkip,
	...routesToDisable,
	ROUTES.SIGN_UP,
	ROUTES.ALERTS_NEW,
];

export function hasTopNav(pathname: string): boolean {
	return !ROUTES_WITHOUT_TOP_NAV.some((route) =>
		matchRoute(pathname, route, { exact: true }),
	);
}
