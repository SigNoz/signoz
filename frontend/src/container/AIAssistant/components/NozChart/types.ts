import type {
	DashboardtypesPanelDTO,
	Querybuildertypesv5QueryRangeRequestDTOVariables,
} from 'api/generated/services/sigNoz.schemas';
import type { PanelTimeWindow } from 'pages/DashboardPage/DashboardContainer/hooks/resolvePanelTimeWindow';
import type { PanelQueryData } from 'pages/DashboardPage/DashboardContainer/queryV5/types';

export type ChartFrameSize = 'default' | 'tall' | 'short';

/** All a chart in a reply needs: what to draw, what to query and over which window. */
export interface NozChartSpec {
	id: string;
	panel: DashboardtypesPanelDTO;
	window: PanelTimeWindow;
	variables?: Querybuildertypesv5QueryRangeRequestDTOVariables;
}

export interface UseNozChartQueryReturn {
	data: PanelQueryData;
	isFetching: boolean;
	error: Error | null;
	refetch: () => void;
}
