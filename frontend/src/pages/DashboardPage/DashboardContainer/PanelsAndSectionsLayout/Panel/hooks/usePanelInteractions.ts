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
import { buildUrl } from 'lib/urlParams/url';
import logEvent from 'api/common/logEvent';
import { DashboardDetailEvents } from 'pages/DashboardPage/constants/events';
import { UpdateTimeInterval } from 'store/actions';
import { useDashboardControl } from 'pages/DashboardPage/DashboardContainer/controls/useDashboardControl';
import { getUnstableCurrentUrl } from 'utils/getUnstableCurrentUrl';

export interface PanelInteractions {
	/** Drag-select a chart range → write it to the URL + global time so every panel re-fetches the same range. */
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
	const onDragSelect = useCallback(
		(start: number, end: number): void => {
			if (!canZoom) {
				return;
			}
			const startTimestamp = Math.trunc(start);
			const endTimestamp = Math.trunc(end);

			const url = getUnstableCurrentUrl();
			url.query.set(QueryParams.startTime, startTimestamp.toString());
			url.query.set(QueryParams.endTime, endTimestamp.toString());
			safeNavigate(buildUrl(pathname, url));

			if (startTimestamp !== endTimestamp) {
				dispatch(UpdateTimeInterval('custom', [startTimestamp, endTimestamp]));
				void logEvent(DashboardDetailEvents.PanelZoomed, { context: 'panel' });
			}
		},
		[canZoom, dispatch, pathname, safeNavigate],
	);

	return { onDragSelect, dashboardPreference };
}
