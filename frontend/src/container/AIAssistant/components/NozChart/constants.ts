import type { PanelKind } from 'pages/DashboardPage/DashboardContainer/Panels/types/panelKind';

import type { ChartFrameSize } from './types';

export const CHART_FRAME_SIZE: Partial<Record<PanelKind, ChartFrameSize>> = {
	'signoz/GeoMapPanel': 'tall',
	'signoz/HeatmapPanel': 'tall',
	'signoz/NumberPanel': 'short',
};

/** Rows a list panel saved without a limit asks for: a reply has no pager. */
export const LIST_ROW_LIMIT = 25;
