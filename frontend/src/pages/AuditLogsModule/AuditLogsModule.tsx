import RouteTab from 'components/RouteTab';
import { TabRoutes } from 'components/RouteTab/types';
import { useAppPathname } from 'lib/router/useAppPathname';

import { auditLogsExplorer } from './constants';

const routes: TabRoutes[] = [auditLogsExplorer];

export default function AuditLogsModule(): JSX.Element {
	const pathname = useAppPathname();

	return <RouteTab routes={routes} activeKey={pathname} flushTabBar />;
}
