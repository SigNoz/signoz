import {
	type SeriesPointSelectionDTO,
	KnownDataViewKeyDTO,
} from '@signozhq/noz-client';
import {
	type DashboardtypesPanelDTO,
	DashboardtypesSourceDTO,
} from 'api/generated/services/sigNoz.schemas';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import type {
	CustomTimeType,
	Time,
} from 'container/TopNav/DateTimeSelectionV2/types';
import { useDashboardFetchRequired } from 'pages/DashboardPage/DashboardContainer/hooks/useDashboardFetchRequired';
import type { PanelQueryTimeOverride } from 'pages/DashboardPage/DashboardContainer/hooks/usePanelQuery';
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
	/** The pinned tooltip's point. */
	point?: SeriesPointSelectionDTO;
}

/** Adds the panel open in View; its query and window only where the model can't read them off the dashboard. */
export function useViewPanelAssistantPath({
	panel,
	panelId,
	draft,
	interval,
	timeWindow,
	point,
}: UseViewPanelAssistantPathArgs): void {
	const pageTime = useGlobalTime((state) => state.selectedTime);
	// The model can't fetch a system dashboard, so its panels always send their query.
	const isSystem =
		useDashboardFetchRequired().dashboard.source ===
		DashboardtypesSourceDTO.system;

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
					point,
				},
			}),
		],
		focused: true,
	});
}
