import ROUTES from 'constants/routes';
import { matchRoute } from 'lib/router/matchRoute';
import { useAppPathname } from 'lib/router/useAppPathname';

import { TracesFunnelDetails, TracesFunnels } from './lazyTabs';

function TracesFunnelTab(): JSX.Element {
	const pathname = useAppPathname();

	return matchRoute(pathname, ROUTES.TRACES_FUNNELS_DETAIL) ? (
		<TracesFunnelDetails />
	) : (
		<TracesFunnels />
	);
}

export default TracesFunnelTab;
