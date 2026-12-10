import { KnownDataViewKeyDTO } from '@signozhq/noz-client';
import type { DashboardtypesPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';

import type { PanelPin } from '../Panels/types/rendererProps';
import { toPanelNode } from '../utils/panelAssistantNode';

interface PinnedPanelAssistantPathInput {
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
}: PinnedPanelAssistantPathInput): void {
	useAssistantContext({
		path: () =>
			pin
				? [
						toPanelNode({
							panelId,
							spec,
							view: {
								key: KnownDataViewKeyDTO.panel_chart,
								withQuery: false,
								point: pin.point,
							},
						}),
					]
				: null,
		focused: !!pin,
	});
}
