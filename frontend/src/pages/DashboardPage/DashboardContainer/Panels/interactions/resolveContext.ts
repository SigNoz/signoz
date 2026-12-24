import { toSharedSignal } from 'container/AIAssistant/pageContext/utils/signals';
import {
	type FilterData,
	isValidQueryName,
} from 'container/QueryTable/Drilldown/drilldownUtils';
import type { ChartClickData } from 'lib/uPlotV2/plugins/TooltipPlugin/types';
import type { PanelSeries } from 'pages/DashboardPage/DashboardContainer/queryV5/types';
import type { BuilderQuery } from 'types/api/v5/queryRange';

import { stepClickTimeRange } from '../utils/drilldown/chartClickTimeRange';
import { getGroupByFilters } from '../utils/drilldown/getGroupByFilters';
import { resolveDrilldownSignal } from '../utils/drilldown/signal';
import type { InteractionContext } from './types';

export interface ResolveContextArgs {
	panelId: string;
	queryName: string | undefined;
	builderQueries: BuilderQuery[];
	/** Group-by key → the clicked point's value; only the query's group-by keys become filters. */
	labels?: Record<string, string>;
	/** Group-by keys the point has no value for, filtered as not existing. */
	missingKeys?: string[];
	/** Replaces the filters derived from `labels`: a table row's group cells. */
	filters?: FilterData[];
	timeRange?: InteractionContext['timeRange'];
	label?: string;
	color?: string;
	cell?: InteractionContext['cell'];
}

/**
 * The context of a click, for any panel kind. Null when the click names no query.
 * A formula has no group-by or signal of its own, so its context carries no filters,
 * and a signal only when every query the panel has shares it.
 */
export function resolveInteractionContext({
	panelId,
	queryName,
	builderQueries,
	labels = {},
	missingKeys,
	filters,
	timeRange,
	label,
	color,
	cell,
}: ResolveContextArgs): InteractionContext | null {
	if (!queryName) {
		return null;
	}
	const builderQuery = builderQueries.find((query) => query.name === queryName);
	return {
		panelId,
		queryName,
		signal: builderQuery
			? resolveDrilldownSignal(builderQuery)
			: toSharedSignal(builderQueries.map(resolveDrilldownSignal)),
		filters:
			filters ??
			(builderQuery ? getGroupByFilters(labels, builderQuery, missingKeys) : []),
		timeRange,
		label,
		color,
		cell,
	};
}

/** The first of `names` that is a builder query of the panel. */
export function pickBuilderQueryName(
	names: Array<string | undefined>,
	builderQueries: BuilderQuery[],
): string | undefined {
	return names.find(
		(name): name is string =>
			!!name &&
			isValidQueryName(name) &&
			builderQueries.some((query) => query.name === name),
	);
}

/**
 * A click on a time-axis chart: the focused series, filtered to its group, over
 * the clicked bucket plus a step. uPlot's series index counts from 1.
 */
export function resolveSeriesClickContext({
	panelId,
	click,
	series,
	builderQueries,
	stepIntervals,
}: {
	panelId: string;
	click: ChartClickData;
	series: PanelSeries[];
	builderQueries: BuilderQuery[];
	stepIntervals?: Record<string, number>;
}): InteractionContext | null {
	const { focusedSeries } = click;
	const panelSeries = focusedSeries && series[focusedSeries.seriesIndex - 1];
	if (!focusedSeries || !panelSeries) {
		return null;
	}
	return resolveInteractionContext({
		panelId,
		queryName: panelSeries.queryName,
		builderQueries,
		labels: panelSeries.labels,
		timeRange: stepClickTimeRange({
			clickedDataTimestamp: click.clickedDataTimestamp,
			queryName: panelSeries.queryName,
			builderQueries,
			stepInterval: stepIntervals?.[panelSeries.queryName],
		}),
		label: focusedSeries.seriesName,
		color: focusedSeries.color,
	});
}
