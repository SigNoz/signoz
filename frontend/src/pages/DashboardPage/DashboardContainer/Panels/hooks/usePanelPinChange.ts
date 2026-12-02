import { useCallback } from 'react';
import type { ChartClickData } from 'lib/uPlotV2/plugins/TooltipPlugin/types';
import type { PanelSeries } from 'pages/DashboardPage/DashboardContainer/queryV5/types';

import type { PanelPin } from '../types/rendererProps';
import { toSeriesPoint } from '../utils/seriesPoint';

type ChartPinChange = (clickData: ChartClickData | null) => void;

/** The chart's pin handler, reporting the panel's pin with the point read from its own series. */
export function usePanelPinChange(
	onPinChange: ((pin: PanelPin | null) => void) | undefined,
	series: PanelSeries[],
	unit?: string,
): ChartPinChange | undefined {
	const handlePinChange = useCallback<ChartPinChange>(
		(clickData) =>
			onPinChange?.(
				clickData ? { point: toSeriesPoint(clickData, series, unit) } : null,
			),
		[onPinChange, series, unit],
	);
	return onPinChange ? handlePinChange : undefined;
}
