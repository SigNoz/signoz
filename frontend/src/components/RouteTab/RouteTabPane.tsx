import { Suspense } from 'react';
import DelayedSpinner from 'components/DelayedSpinner/DelayedSpinner';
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
			<Suspense
				fallback={<DelayedSpinner height="100%" testId="route-tab-loading" />}
			>
				<Component />
			</Suspense>
		</OverlayScrollbar>
	);
}

export default RouteTabPane;
