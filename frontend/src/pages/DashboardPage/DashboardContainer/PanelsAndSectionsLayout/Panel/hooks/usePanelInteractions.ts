import { useCallback, useMemo } from 'react';
// eslint-disable-next-line no-restricted-imports -- TODO: migrate global time dispatch off redux
import { useDispatch } from 'react-redux';
import { useAppLocation } from 'lib/router/useAppLocation';
import { useAppParams } from 'lib/router/useAppParams';
import { QueryParams } from 'constants/query';
import { PanelMode } from 'lib/visualization/panels/types';
import type { DashboardPreference } from 'pages/DashboardPage/DashboardContainer/Panels/types/rendererProps';
import { useDashboardCursorSyncMode } from 'hooks/dashboard/useDashboardCursorSyncMode';
import { useSyncTooltipFilterMode } from 'hooks/dashboard/useSyncTooltipFilterMode';
import { useSafeNavigate } from 'hooks/useSafeNavigate';
import useUrlQuery from 'hooks/useUrlQuery';
import logEvent from 'api/common/logEvent';
import { DashboardDetailEvents } from 'pages/DashboardPage/constants/events';
import { UpdateTimeInterval } from 'store/actions';
import { useHostTimeStore } from 'pages/DashboardPage/DashboardContainer/hooks/useHostTimeStore';
import {
	createCustomTimeRange,
	NANO_SECOND_MULTIPLIER,
	useGlobalTime,
} from 'store/globalTime';
import { useDashboardControl } from 'pages/DashboardPage/DashboardContainer/controls/useDashboardControl';

const logPanelZoomed = (): void =>
	void logEvent(DashboardDetailEvents.PanelZoomed, { context: 'panel' });

export interface PanelInteractions {
	/** Drag-select a chart range → write it to the dashboard's time (and the URL) so every panel re-fetches the same range. */
	onDragSelect: (start: number, end: number) => void;
	/** Dashboard-wide rendering preferences (cursor sync, tooltip filter). */
	dashboardPreference: DashboardPreference;
}

/**
 * Cross-panel interactions shared by every dashboard-view panel: drag-to-zoom
 * time selection and the cursor-sync / tooltip-filter preferences.
 */
export function usePanelInteractions(): PanelInteractions {
	const dispatch = useDispatch();
	const { pathname } = useAppLocation();
	const { safeNavigate } = useSafeNavigate();
	const urlQuery = useUrlQuery();
	const { dashboardId } = useAppParams<{ dashboardId: string }>();

	const [syncMode] = useDashboardCursorSyncMode(
		dashboardId,
		PanelMode.DASHBOARD_VIEW,
	);
	const [syncFilterMode] = useSyncTooltipFilterMode(dashboardId);

	const dashboardPreference = useMemo<DashboardPreference>(
		() => ({ syncMode, syncFilterMode, dashboardId }),
		[syncMode, syncFilterMode, dashboardId],
	);

	const canZoom = useDashboardControl('panelActions.zoom');
	const hostTimeStore = useHostTimeStore();
	const setHostTime = useGlobalTime((s) => s.setSelectedTime);
	const onDragSelect = useCallback(
		(start: number, end: number): void => {
			if (!canZoom) {
				return;
			}
			const startTimestamp = Math.trunc(start);
			const endTimestamp = Math.trunc(end);

			// The host's store syncs its own URL params.
			if (hostTimeStore) {
				if (startTimestamp !== endTimestamp) {
					setHostTime(
						createCustomTimeRange(
							startTimestamp * NANO_SECOND_MULTIPLIER,
							endTimestamp * NANO_SECOND_MULTIPLIER,
						),
					);
					logPanelZoomed();
				}
				return;
			}

			urlQuery.set(QueryParams.startTime, startTimestamp.toString());
			urlQuery.set(QueryParams.endTime, endTimestamp.toString());
			safeNavigate(`${pathname}?${urlQuery.toString()}`);

			if (startTimestamp !== endTimestamp) {
				dispatch(UpdateTimeInterval('custom', [startTimestamp, endTimestamp]));
				logPanelZoomed();
			}
		},
		[
			canZoom,
			dispatch,
			hostTimeStore,
			setHostTime,
			pathname,
			safeNavigate,
			urlQuery,
		],
	);

	return { onDragSelect, dashboardPreference };
}
