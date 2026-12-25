import RouteTab from 'components/RouteTab';
import { TabRoutes } from 'components/RouteTab/types';
import { useAppPathname } from 'lib/router/useAppPathname';

import { Explorer } from './constants';

import './ApiMonitoringPage.styles.scss';

const routes: TabRoutes[] = [Explorer];

function ApiMonitoringPage(): JSX.Element {
	const pathname = useAppPathname();

	return (
		<RouteTab
			className="api-monitoring-page"
			flushTabBar
			routes={routes}
			activeKey={pathname}
		/>
	);
}

export default ApiMonitoringPage;
