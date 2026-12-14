import { useCallback } from 'react';
import type { ChartClickData } from 'lib/uPlotV2/plugins/TooltipPlugin/types';
import type { PanelSeries } from 'pages/DashboardPage/DashboardContainer/queryV5/types';

import type { PanelPin } from '../types/rendererProps';
import { toSeriesPoint } from '../utils/seriesPoint';

type ChartPinChange = (clickData: ChartClickData | null) => void;

interface UsePanelPinChangeArgs {
	onPinChange?: (pin: PanelPin | null) => void;
	series: PanelSeries[];
}

/** The chart's pin handler, reporting the panel's pin with the point read from its own series. */
export function usePanelPinChange({
	onPinChange,
	series,
}: UsePanelPinChangeArgs): ChartPinChange | undefined {
	const handlePinChange = useCallback<ChartPinChange>(
		(clickData) =>
			onPinChange?.(
				clickData ? { point: toSeriesPoint(clickData, series) } : null,
			),
		[onPinChange, series],
	);
	return onPinChange ? handlePinChange : undefined;
}
