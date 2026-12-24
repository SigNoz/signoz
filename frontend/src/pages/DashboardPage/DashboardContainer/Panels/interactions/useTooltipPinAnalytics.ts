import { useCallback, useRef } from 'react';
import logEvent from 'api/common/logEvent';
import { Events } from 'constants/events';

import type { ChartPinChange } from '../types/interactions';

/** Records a panel's tooltip pinning and unpinning, then hands the pin on. An unmount while pinned counts as an unpin. */
export function useTooltipPinAnalytics(
	panelId: string,
	onPinChange?: ChartPinChange,
): ChartPinChange {
	const isPinnedRef = useRef(false);
	return useCallback<ChartPinChange>(
		(clickData) => {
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
