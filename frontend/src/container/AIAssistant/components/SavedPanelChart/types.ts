import type { DashboardtypesDashboardSpecDTO } from 'api/generated/services/sigNoz.schemas';
import type { PanelTimeWindow } from 'pages/DashboardPage/DashboardContainer/hooks/resolvePanelTimeWindow';

import type { SavedPanelInput } from './schemas';

/** A finished call that ran a saved dashboard panel. */
export interface SavedPanelCall {
	input: SavedPanelInput;
	/** The window the tool queried, so the chart shows what Noz read. */
	window: PanelTimeWindow;
}

export interface UseSavedPanelDashboardReturn {
	spec: DashboardtypesDashboardSpecDTO | undefined;
	isLoading: boolean;
}
