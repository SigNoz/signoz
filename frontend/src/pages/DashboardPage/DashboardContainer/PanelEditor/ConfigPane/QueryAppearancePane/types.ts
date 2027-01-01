import type { DashboardtypesPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';
import type { SectionConfig } from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import type { LegendSeries } from 'pages/DashboardPage/DashboardContainer/Panels/utils/legendSeries';

import type { ChartQueryView } from '../sections/ChartAppearanceSection/types';

export interface UseQueryAppearancePaneArgs {
	spec: DashboardtypesPanelSpecDTO;
	/** The kind's declared sections. */
	sections: SectionConfig[];
	legendSeries: LegendSeries[];
	onChangeSpec: (next: DashboardtypesPanelSpecDTO) => void;
}

export interface UseQueryAppearancePaneReturn {
	/** The query being edited; `null` once the panel no longer has it. */
	query: ChartQueryView | null;
	/** Whether the default look is being edited. */
	isDefaultAppearance: boolean;
	/** Takes a query's column key, or `DEFAULT_APPEARANCE_KEY`. */
	openQuery: (columnKey: string) => void;
	saveQuery: () => void;
	discardQuery: () => void;
}
