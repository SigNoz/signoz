import type {
	PanelChartAppearanceSlice,
	QueryAppearanceSlice,
} from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import type { ChartQuery } from 'pages/DashboardPage/DashboardContainer/Panels/utils/chartAppearance/chartQueries';

import type { FieldResetProps } from '../../utils/changes';

/** A field a query can override. */
export type AppearanceField = keyof QueryAppearanceSlice;

/** Where a query's value for a field comes from. */
export enum FieldSource {
	QUERY = 'query',
	PANEL = 'panel',
	/** The panel's too, and the query can't change it while its series stack. */
	STACK = 'stack',
}

export interface AppearanceFieldStatus extends FieldResetProps {
	/** Unset while the panel's own defaults are edited. */
	source?: FieldSource;
}

export interface ChartQueryView extends ChartQuery {
	/** The color it is drawn in; unset when its series differ in color. */
	color?: string;
	isStacked: boolean;
}

export interface UseQueryOverrideArgs {
	appearance: PanelChartAppearanceSlice;
	query: ChartQueryView;
	onChange: (next: PanelChartAppearanceSlice) => void;
}

export interface UseQueryOverrideReturn {
	/** What the query is drawn with. */
	effective: PanelChartAppearanceSlice;
	isCustomized: boolean;
	getFieldStatus: (...fields: AppearanceField[]) => AppearanceFieldStatus;
	setFields: (fields: Partial<PanelChartAppearanceSlice>) => void;
	resetAll: () => void;
}
