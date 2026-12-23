import { useLocation } from 'react-use';
import RouteTab from 'components/RouteTab';
import { TabRoutes } from 'components/RouteTab/types';

import { auditLogsExplorer } from './constants';

const routes: TabRoutes[] = [auditLogsExplorer];

export default function AuditLogsModule(): JSX.Element {
	const { pathname } = useLocation();

	return <RouteTab routes={routes} activeKey={pathname} flushTabBar />;
}
