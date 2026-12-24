import { useZoomOut } from 'hooks/useZoomOut';
import { getNextZoomOutRange } from 'lib/zoomOutUtils';
import { useDashboardTime } from 'pages/DashboardPage/DashboardContainer/hooks/useDashboardTime';
import { useHostTimeStore } from 'pages/DashboardPage/DashboardContainer/hooks/useHostTimeStore';

import { buildExtendWindow, ExtendTimeWindow } from './extendWindow';
import {
	createCustomTimeRange,
	NANO_SECOND_MULTIPLIER,
	useGlobalTime,
} from '@/store/globalTime';

/**
 * Default empty-state extender: widen the dashboard's time via the shared
 * zoom-out ladder. Page time goes through `useZoomOut` (dispatch + URL sync), a
 * host's own time through its store; the View modal overrides this with its own
 * local extender via the store.
 */
export function useExtendTimeWindow(): ExtendTimeWindow {
	const { minTime, maxTime } = useDashboardTime();
	const hostTimeStore = useHostTimeStore();
	const setHostTime = useGlobalTime((s) => s.setSelectedTime);
	const extendPageTime = useZoomOut();
	const result = getNextZoomOutRange(
		Math.floor(minTime / NANO_SECOND_MULTIPLIER),
		Math.floor(maxTime / NANO_SECOND_MULTIPLIER),
	);
	const extendHostTime = (): void => {
		if (!result) {
			return;
		}
		const [startMs, endMs] = result.range;
		setHostTime(
			result.preset ??
				createCustomTimeRange(
					startMs * NANO_SECOND_MULTIPLIER,
					endMs * NANO_SECOND_MULTIPLIER,
				),
		);
	};
	return buildExtendWindow(
		result,
		hostTimeStore ? extendHostTime : extendPageTime,
	);
}
