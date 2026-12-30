import Loadable from 'components/Loadable';
import { TabRoutes } from 'components/RouteTab/types';
import { QueryParams } from 'constants/query';
import ROUTES from 'constants/routes';
import { AlertDetailsTab } from 'container/AlertHistory/types';
import { buildRoutePath } from 'lib/router/buildRoutePath';
import { History, Table } from '@signozhq/icons';
import { buildUrl, emptyUrl } from 'lib/urlParams/url';
import { useUrlParts } from 'lib/urlParams/useUrlParts';
import BetaTag from 'periscope/components/BetaTag/BetaTag';

const EditRules = Loadable(() => import('pages/EditRules'));
const AlertHistory = Loadable(() => import('container/AlertHistory'));

export const useRouteTabUtils = (): { routes: TabRoutes[] } => {
	const current = useUrlParts();

	const getRouteUrl = (tab: AlertDetailsTab): string => {
		switch (tab) {
			case AlertDetailsTab.OVERVIEW:
				return buildUrl(buildRoutePath(ROUTES.ALERT_OVERVIEW), current);
			case AlertDetailsTab.HISTORY: {
				const url = emptyUrl();
				[QueryParams.ruleId, QueryParams.relativeTime].forEach((key) =>
					url.query.set(key, String(current.query.get(key))),
				);
				return buildUrl(buildRoutePath(ROUTES.ALERT_HISTORY), url);
			}
			default:
				return '';
		}
	};

	const routes = [
		{
			Component: EditRules,
			name: (
				<div className="tab-item" data-testid="alert-details-tab-overview">
					<Table size={14} />
					Overview
				</div>
			),
			route: getRouteUrl(AlertDetailsTab.OVERVIEW),
			key: ROUTES.ALERT_OVERVIEW,
		},
		{
			Component: AlertHistory,
			name: (
				<div className="tab-item" data-testid="alert-details-tab-history">
					<History size={14} />
					History
					<BetaTag />
				</div>
			),
			route: getRouteUrl(AlertDetailsTab.HISTORY),
			key: ROUTES.ALERT_HISTORY,
		},
	];

	return { routes };
};
