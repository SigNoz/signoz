import { KnownDataViewKeyDTO } from '@signozhq/noz-client';
import {
	type DashboardtypesPanelDTO,
	DashboardtypesSourceDTO,
	type Querybuildertypesv5QueryRangeRequestDTO,
} from 'api/generated/services/sigNoz.schemas';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';

import type { PanelPin } from '../Panels/types/rendererProps';
import {
	toPanelNode,
	toPreferenceTimeRange,
} from '../utils/panelAssistantNode';
import { useDashboardFetchRequired } from './useDashboardFetchRequired';

interface UsePinnedPanelAssistantPathArgs {
	panelId: string;
	panel: DashboardtypesPanelDTO;
	/** The request the panel ran. */
	previewRequest?: Querybuildertypesv5QueryRangeRequestDTO;
	/** The pinned tooltip; its point is absent when no series was under the cursor. */
	pin: PanelPin | null;
}

/** Adds the panel with its pinned point as the focused path while a tooltip is pinned. */
export function usePinnedPanelAssistantPath({
	panelId,
	panel,
	previewRequest,
	pin,
}: UsePinnedPanelAssistantPathArgs): void {
	// The model can't fetch a system dashboard, so its panels always send their query.
	const isSystem =
		useDashboardFetchRequired().dashboard.source ===
		DashboardtypesSourceDTO.system;
	useAssistantContext({
		path: () =>
			pin
				? [
						toPanelNode({
							panelId,
							spec: panel.spec,
							view: {
								key: KnownDataViewKeyDTO.panel_chart,
								withQuery: isSystem,
								time: toPreferenceTimeRange(panel, previewRequest),
								point: pin.point,
							},
						}),
					]
				: null,
		focused: !!pin,
	});
}
