import { Suspense } from 'react';
import OverlayScrollbar from 'components/OverlayScrollbar/OverlayScrollbar';
import Spinner from 'components/Spinner';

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
				fallback={
					<Spinner
						size="large"
						tip="Loading..."
						height="100%"
						testId="route-tab-loading"
					/>
				}
			>
				<Component />
			</Suspense>
		</OverlayScrollbar>
	);
}

export default RouteTabPane;
