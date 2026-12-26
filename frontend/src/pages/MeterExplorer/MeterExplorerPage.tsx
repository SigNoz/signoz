import RouteTab from 'components/RouteTab';
import { TabRoutes } from 'components/RouteTab/types';
import ROUTES from 'constants/routes';
import { useAppPathname } from 'lib/router/useAppPathname';

import { Explorer, Meter } from './constants';

import './MeterExplorer.styles.scss';

const routes: TabRoutes[] = [Meter, Explorer];

function MeterExplorerPage(): JSX.Element {
	const pathname = useAppPathname();

	return (
		<RouteTab
			className="meter-explorer-page"
			flushTabBar
			routes={routes}
			activeKey={pathname}
			defaultActiveKey={ROUTES.METER}
		/>
	);
}

export default MeterExplorerPage;
