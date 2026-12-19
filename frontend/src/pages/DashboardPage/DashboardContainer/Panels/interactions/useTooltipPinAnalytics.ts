import { useCallback, useRef } from 'react';
import logEvent from 'api/common/logEvent';
import { Events } from 'constants/events';
import type { ChartClickData } from 'lib/uPlotV2/plugins/TooltipPlugin/types';

type ChartPinChange = (clickData: ChartClickData | null) => void;

/** Records a panel's tooltip pinning and unpinning, then hands the pin on. An unmount while pinned counts as an unpin. */
export function useTooltipPinAnalytics(
	panelId: string,
	onPinChange?: ChartPinChange,
): ChartPinChange {
	const isPinnedRef = useRef(false);
	return useCallback(
		(clickData: ChartClickData | null): void => {
			const isPinned = clickData != null;
			if (isPinned !== isPinnedRef.current) {
				isPinnedRef.current = isPinned;
				void logEvent(isPinned ? Events.TOOLTIP_PINNED : Events.TOOLTIP_UNPINNED, {
					id: panelId,
				});
			}
			onPinChange?.(clickData);
		},
		[panelId, onPinChange],
	);
}
