import logEvent from 'api/common/logEvent';
import RouteTab from 'components/RouteTab';
import { TabRoutes } from 'components/RouteTab/types';
import ROUTES from 'constants/routes';
import { useAppPathname } from 'lib/router/useAppPathname';

import { tracesExplorer, tracesFunnel } from './constants';

import './TracesModulePage.styles.scss';

const routes: TabRoutes[] = [tracesExplorer, tracesFunnel];

function TracesModulePage(): JSX.Element {
	const pathname = useAppPathname();

	const handleTabChange = (activeRoute: string): void => {
		if (activeRoute === ROUTES.TRACES_FUNNELS) {
			logEvent('Trace Funnels: visited from trace explorer page', {});
		}
	};

	return (
		<RouteTab
			className="traces-module-container"
			flushTabBar
			routes={routes}
			activeKey={
				pathname.includes(ROUTES.TRACES_FUNNELS) ? ROUTES.TRACES_FUNNELS : pathname
			}
			onChangeHandler={handleTabChange}
		/>
	);
}

export default TracesModulePage;
