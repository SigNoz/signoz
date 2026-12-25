import RouteTab from 'components/RouteTab';
import { TabRoutes } from 'components/RouteTab/types';
import { useAppPathname } from 'lib/router/useAppPathname';

import { Hosts, Kubernetes } from './constants';

import './InfrastructureMonitoring.styles.scss';

const routes: TabRoutes[] = [Hosts, Kubernetes];

export default function InfrastructureMonitoringPage(): JSX.Element {
	const pathname = useAppPathname();

	return (
		<RouteTab
			className="infra-monitoring-module-container"
			routes={routes}
			activeKey={pathname}
			flushTabBar
		/>
	);
}
