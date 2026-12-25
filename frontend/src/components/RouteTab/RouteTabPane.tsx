import DelayedSpinner from 'components/DelayedSpinner/DelayedSpinner';
import LazyBoundary from 'components/LazyBoundary';
import OverlayScrollbar from 'components/OverlayScrollbar/OverlayScrollbar';

import type { TabRoutes } from './types';

interface RouteTabPaneProps {
	component: TabRoutes['Component'];
}

function RouteTabPane({
	component: Component,
}: RouteTabPaneProps): JSX.Element {
	return (
		<OverlayScrollbar>
			<LazyBoundary
				fallback={<DelayedSpinner height="100%" testId="route-tab-loading" />}
			>
				<Component />
			</LazyBoundary>
		</OverlayScrollbar>
	);
}

export default RouteTabPane;
