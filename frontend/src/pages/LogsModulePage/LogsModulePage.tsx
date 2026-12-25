import RouteTab from 'components/RouteTab';
import { TabRoutes } from 'components/RouteTab/types';
import { useAppPathname } from 'lib/router/useAppPathname';

import { logsExplorer, logsPipelines } from './constants';

import './LogsModulePage.styles.scss';

const routes: TabRoutes[] = [logsExplorer, logsPipelines];

export default function LogsModulePage(): JSX.Element {
	const pathname = useAppPathname();

	return (
		<RouteTab
			className="logs-module-container"
			flushTabBar
			routes={routes}
			activeKey={pathname}
		/>
	);
}
