import { KnownDataViewKeyDTO } from '@signozhq/noz-client';
import {
	type DashboardtypesPanelSpecDTO,
	DashboardtypesSourceDTO,
} from 'api/generated/services/sigNoz.schemas';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';

import type { PanelPin } from '../Panels/types/rendererProps';
import { toPanelNode } from '../utils/panelAssistantNode';
import { useDashboardFetchRequired } from './useDashboardFetchRequired';

interface UsePinnedPanelAssistantPathArgs {
	panelId: string;
	spec: DashboardtypesPanelSpecDTO;
	/** The pinned tooltip; its point is absent when no series was under the cursor. */
	pin: PanelPin | null;
}

/** Adds the panel with its pinned point as the focused path while a tooltip is pinned. */
export function usePinnedPanelAssistantPath({
	panelId,
	spec,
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
							spec,
							view: {
								key: KnownDataViewKeyDTO.panel_chart,
								withQuery: isSystem,
								point: pin.point,
							},
						}),
					]
				: null,
		focused: !!pin,
	});
}
