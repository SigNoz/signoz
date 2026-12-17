import { isValidQueryName } from 'container/QueryTable/Drilldown/drilldownUtils';
import type { ChartClickData } from 'lib/uPlotV2/plugins/TooltipPlugin/types';
import type { PanelSeries } from 'pages/DashboardPage/DashboardContainer/queryV5/types';
import type { BuilderQuery } from 'types/api/v5/queryRange';

import type {
	DrilldownClickPayload,
	DrilldownContext,
} from '../../types/drilldown';

import { getGroupByFilters } from './getGroupByFilters';
import { resolveDrilldownSignal } from './signal';

interface EnrichChartClickArgs {
	clickData: ChartClickData;
	/** Flattened series in the same order they were added to uPlot (see `prepareAlignedData`/`addSeries`). */
	series: PanelSeries[];
	/** The panel's builder queries, for resolving the clicked series' signal by `queryName`. */
	builderQueries: BuilderQuery[];
	/** Explorer time window; the caller computes it (clicked bucket ±step for time charts, panel window for histograms). */
	timeRange?: { startTime: number; endTime: number };
}

/**
 * Turns a uPlot click (time-series or bar) into a drilldown payload. Resolves the clicked series via
 * uPlot's series index (index 0 is the x-axis, so data series start at 1 → `series[seriesIndex - 1]`)
 * and builds equality filters from its group-by label values. Returns `null` when the click can't be
 * attributed to a drillable series (no focused series, unmapped index, or a formula query).
 */
export function enrichChartClick({
	clickData,
	series,
	builderQueries,
	timeRange,
}: EnrichChartClickArgs): DrilldownClickPayload | null {
	const { focusedSeries } = clickData;
	if (!focusedSeries) {
		return null;
	}
	const context = resolveSeriesContext({
		seriesIndex: focusedSeries.seriesIndex,
		seriesLabel: focusedSeries.seriesName,
		seriesColor: focusedSeries.color,
		series,
		builderQueries,
		timeRange,
	});
	return (
		context && {
			coordinates: { x: clickData.absoluteMouseX, y: clickData.absoluteMouseY },
			context,
		}
	);
}

export interface ResolveSeriesContextArgs {
	/** uPlot's 1-based series index; index 0 is the x axis. */
	seriesIndex: number;
	seriesLabel: string;
	seriesColor?: string;
	series: PanelSeries[];
	builderQueries: BuilderQuery[];
	timeRange?: { startTime: number; endTime: number };
}

/**
 * The drilldown context of one drawn series: its query, signal and the equality filters
 * from its group-by labels. `null` when the series can't be drilled (unmapped index, formula).
 */
export function resolveSeriesContext({
	seriesIndex,
	seriesLabel,
	seriesColor,
	series,
	builderQueries,
	timeRange,
}: ResolveSeriesContextArgs): DrilldownContext | null {
	const panelSeries = series[seriesIndex - 1];
	if (!panelSeries || !isValidQueryName(panelSeries.queryName)) {
		return null;
	}

	const builderQuery = builderQueries.find(
		(query) => query.name === panelSeries.queryName,
	);

	return {
		queryName: panelSeries.queryName,
		signal: resolveDrilldownSignal(builderQuery),
		filters: builderQuery
			? getGroupByFilters(panelSeries.labels, builderQuery)
			: [],
		timeRange,
		label: seriesLabel,
		seriesColor,
	};
}
