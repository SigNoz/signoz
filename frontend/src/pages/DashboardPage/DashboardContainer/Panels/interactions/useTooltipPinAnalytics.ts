import { useCallback } from 'react';
import logEvent from 'api/common/logEvent';
import { Events } from 'constants/events';

/** Records a panel's tooltip pinning and unpinning. */
export function useTooltipPinAnalytics(
	panelId: string,
): (isPinned: boolean) => void {
	return useCallback(
		(isPinned: boolean): void => {
			void logEvent(isPinned ? Events.TOOLTIP_PINNED : Events.TOOLTIP_UNPINNED, {
				id: panelId,
			});
		},
		[panelId],
	);
}
