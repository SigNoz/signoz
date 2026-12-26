import { lazy } from 'react';
import LazyBoundary from 'components/LazyBoundary';
import { lazyRetry } from 'utils/lazyWithRetries';

import PanelStyles from '../../panel.module.scss';
import type { PanelRendererProps } from '../../types/rendererProps';

const GeoMapPanelBody = lazy(() =>
	lazyRetry(() => import('./components/GeoMapPanelBody/GeoMapPanelBody')),
);

function GeoMapPanelRenderer(
	props: PanelRendererProps<'signoz/GeoMapPanel'>,
): JSX.Element {
	return (
		<div
			data-testid="geo-map-panel-renderer"
			className={PanelStyles.panelContainer}
		>
			<LazyBoundary fallback={null}>
				<GeoMapPanelBody {...props} />
			</LazyBoundary>
		</div>
	);
}

export default GeoMapPanelRenderer;
