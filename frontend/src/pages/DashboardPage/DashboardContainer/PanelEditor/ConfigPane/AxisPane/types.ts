import type { DashboardtypesPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';

export interface UseAxisPaneArgs {
	spec: DashboardtypesPanelSpecDTO;
	onChangeSpec: (next: DashboardtypesPanelSpecDTO) => void;
}

export interface UseAxisPaneReturn {
	/** The axis being edited; `null` while the pane shows the panel's own config. */
	axisId: string | null;
	openAxis: (axisId: string) => void;
	saveAxis: () => void;
	discardAxis: () => void;
}
