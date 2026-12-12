import {
	type SeriesPointSelectionDTO,
	KnownDataViewKeyDTO,
} from '@signozhq/noz-client';
import type { DashboardtypesPanelDTO } from 'api/generated/services/sigNoz.schemas';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import type {
	CustomTimeType,
	Time,
} from 'container/TopNav/DateTimeSelectionV2/types';
import type { PanelQueryTimeOverride } from 'pages/DashboardPage/DashboardContainer/hooks/usePanelQuery';
import {
	hasPanelQueryChanged,
	toPanelNode,
	toViewTimeRange,
} from 'pages/DashboardPage/DashboardContainer/utils/panelAssistantNode';
import { useGlobalTimeStore } from 'store/globalTime';

interface ViewPanelAssistantPathInput {
	/** The saved panel, which the model can read from the dashboard. */
	panel: DashboardtypesPanelDTO;
	panelId: string;
	/** What the modal shows, after any drilldown or Stage & Run. */
	draft: DashboardtypesPanelDTO;
	interval: Time | CustomTimeType;
	timeWindow: PanelQueryTimeOverride;
	/** The pinned tooltip's point. */
	point?: SeriesPointSelectionDTO;
}

/** Adds the panel open in View; its query and window only where they differ from the dashboard's. */
export function useViewPanelAssistantPath({
	panel,
	panelId,
	draft,
	interval,
	timeWindow,
	point,
}: ViewPanelAssistantPathInput): void {
	const pageTime = useGlobalTimeStore((state) => state.selectedTime);

	useAssistantContext({
		path: () => [
			toPanelNode({
				panelId,
				spec: draft.spec,
				view: {
					key: KnownDataViewKeyDTO.panel_chart,
					withQuery: hasPanelQueryChanged(panel.spec.queries, draft.spec.queries),
					time: toViewTimeRange(interval, timeWindow, pageTime),
					point,
				},
			}),
		],
		focused: true,
	});
}
