import { useState } from 'react';
import { KnownDataViewKeyDTO } from '@signozhq/noz-client';
import type { DashboardtypesPanelDTO } from 'api/generated/services/sigNoz.schemas';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import type {
	CustomTimeType,
	Time,
} from 'container/TopNav/DateTimeSelectionV2/types';
import { useIsSystemDashboard } from 'pages/DashboardPage/DashboardContainer/hooks/useIsSystemDashboard';
import type { PanelQueryTimeOverride } from 'pages/DashboardPage/DashboardContainer/hooks/usePanelQuery';
import type { PanelPin } from 'pages/DashboardPage/DashboardContainer/Panels/types/interactions';
import {
	hasPanelQueryChanged,
	toPanelNode,
	toViewTimeRange,
} from 'pages/DashboardPage/DashboardContainer/utils/panelAssistantNode';
import { useGlobalTime } from 'store/globalTime';

interface UseViewPanelAssistantPathArgs {
	/** The saved panel, which the model can read from a dashboard that isn't a system one. */
	panel: DashboardtypesPanelDTO;
	panelId: string;
	/** What the modal shows, after any drilldown or Stage & Run. */
	draft: DashboardtypesPanelDTO;
	interval: Time | CustomTimeType;
	timeWindow: PanelQueryTimeOverride;
}

type UseViewPanelAssistantPathReturn = (pin: PanelPin | null) => void;

/** Adds the panel open in View; its query and window only where the model can't read them off the dashboard. Returns the chart's pin handler. */
export function useViewPanelAssistantPath({
	panel,
	panelId,
	draft,
	interval,
	timeWindow,
}: UseViewPanelAssistantPathArgs): UseViewPanelAssistantPathReturn {
	// The pinned tooltip; its point is absent when no series was under the cursor.
	const [pin, setPin] = useState<PanelPin | null>(null);
	const pageTime = useGlobalTime((state) => state.selectedTime);
	const isSystem = useIsSystemDashboard();

	useAssistantContext({
		path: () => [
			toPanelNode({
				panelId,
				spec: draft.spec,
				view: {
					key: KnownDataViewKeyDTO.panel_chart,
					sendQuery:
						isSystem || hasPanelQueryChanged(panel.spec.queries, draft.spec.queries),
					time: toViewTimeRange(interval, timeWindow, pageTime),
					point: pin?.point,
				},
			}),
		],
		focused: true,
	});
	return setPin;
}
