import { useZoomOut } from 'hooks/useZoomOut';
import { getNextZoomOutRange } from 'lib/zoomOutUtils';
import { useDashboardControl } from 'pages/DashboardPage/DashboardContainer/controls/useDashboardControl';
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
 * local extender via the store. Off where the host fixes the time (`panelActions.zoom`).
 */
export function useExtendTimeWindow(): ExtendTimeWindow {
	const { minTime, maxTime } = useDashboardTime();
	const hostTimeStore = useHostTimeStore();
	const setHostTime = useGlobalTime((s) => s.setSelectedTime);
	const extendPageTime = useZoomOut();
	const canChangeTime = useDashboardControl('panelActions.zoom');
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
		canChangeTime ? result : null,
		hostTimeStore ? extendHostTime : extendPageTime,
	);
}
