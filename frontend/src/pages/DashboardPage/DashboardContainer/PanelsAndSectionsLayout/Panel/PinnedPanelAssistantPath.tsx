import {
	type SeriesPointSelectionDTO,
	KnownDataViewKeyDTO,
} from '@signozhq/noz-client';
import type { DashboardtypesPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';
import { usePanelAssistantPath } from 'pages/DashboardPage/DashboardContainer/hooks/usePanelAssistantPath';

interface PinnedPanelAssistantPathProps {
	panelId: string;
	spec: DashboardtypesPanelSpecDTO;
	point?: SeriesPointSelectionDTO;
}

/** Adds the panel with its pinned point as the focused path; mounted only while the tooltip is pinned. */
function PinnedPanelAssistantPath({
	panelId,
	spec,
	point,
}: PinnedPanelAssistantPathProps): null {
	usePanelAssistantPath({
		panelId,
		spec,
		view: { key: KnownDataViewKeyDTO.panel_chart, withQuery: false, point },
	});
	return null;
}

export default PinnedPanelAssistantPath;
