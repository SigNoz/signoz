import { useCallback } from 'react';
import type { PanelSeries } from 'pages/DashboardPage/DashboardContainer/queryV5/types';

import type { ChartPinChange, PinChange } from '../types/interactions';
import { toSeriesPoint } from '../utils/seriesPoint';

interface UsePanelPinChangeArgs {
	onPinChange?: PinChange;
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
