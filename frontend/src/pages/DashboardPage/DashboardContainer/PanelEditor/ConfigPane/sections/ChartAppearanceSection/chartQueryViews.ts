import type {
	DashboardtypesLegendDTO,
	DashboardtypesPanelSpecDTO,
} from 'api/generated/services/sigNoz.schemas';
import type {
	SectionControls,
	SectionKind,
} from 'pages/DashboardPage/DashboardContainer/Panels/types/sections';
import {
	listChartQueries,
	listStackedColumnKeys,
} from 'pages/DashboardPage/DashboardContainer/Panels/utils/chartAppearance/chartQueries';
import type { LegendSeries } from 'pages/DashboardPage/DashboardContainer/Panels/utils/legendSeries';
import { getPluginSlice } from 'pages/DashboardPage/DashboardContainer/Panels/utils/pluginSlice';

import type { ChartQueryView } from './types';

interface GetChartQueryViewsArgs {
	spec: DashboardtypesPanelSpecDTO;
	/** Unset for a kind whose queries can't be styled on their own. */
	controls: SectionControls[SectionKind.ChartAppearance]['queries'];
	legendSeries?: LegendSeries[];
}

/** The panel's queries as the "By query" list and the query pane show them. */
export function getChartQueryViews({
	spec,
	controls,
	legendSeries = [],
}: GetChartQueryViewsArgs): ChartQueryView[] {
	if (!controls) {
		return [];
	}
	const queries = listChartQueries(spec.queries ?? []);
	const stackedKeys = controls.canStack
		? listStackedColumnKeys(
				spec,
				queries.map(({ columnKey }) => columnKey),
			)
		: new Set<string>();
	const customColors = getPluginSlice<DashboardtypesLegendDTO>(
		spec,
		'legend',
	)?.customColors;
	return queries.map((query) => {
		const colors = new Set(
			legendSeries
				.filter(({ columnKeys }) => columnKeys?.includes(query.columnKey))
				.map(({ label, defaultColor }) => customColors?.[label] ?? defaultColor),
		);
		return {
			...query,
			color: colors.size === 1 ? [...colors][0] : undefined,
			isStacked: stackedKeys.has(query.columnKey),
		};
	});
}
