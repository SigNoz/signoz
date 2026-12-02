import { useMemo } from 'react';
import {
	type SeriesPointSelectionDTO,
	type TimeRangeDTO,
	KnownDataViewKeyDTO,
} from '@signozhq/noz-client';
import type { DashboardtypesPanelDTO } from 'api/generated/services/sigNoz.schemas';
import type {
	CustomTimeType,
	Time,
} from 'container/TopNav/DateTimeSelectionV2/types';
import { usePanelAssistantPath } from 'pages/DashboardPage/DashboardContainer/hooks/usePanelAssistantPath';
import type { PanelQueryTimeOverride } from 'pages/DashboardPage/DashboardContainer/hooks/usePanelQuery';
import { hasPanelQueryChanged } from 'pages/DashboardPage/DashboardContainer/utils/panelAssistantNode';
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
	const pageInterval = useGlobalTimeStore((state) => state.selectedTime);
	const isQueryChanged = useMemo(
		() => hasPanelQueryChanged(panel.spec.queries, draft.spec.queries),
		[panel.spec.queries, draft.spec.queries],
	);
	const time: TimeRangeDTO | undefined =
		interval === pageInterval
			? undefined
			: {
					mode: 'range',
					startMs: timeWindow.startMs,
					endMs: timeWindow.endMs,
					...(interval === 'custom' ? {} : { preset: interval }),
				};

	usePanelAssistantPath({
		panelId,
		spec: draft.spec,
		view: {
			key: KnownDataViewKeyDTO.panel_chart,
			withQuery: isQueryChanged,
			time,
			point,
		},
	});
}
