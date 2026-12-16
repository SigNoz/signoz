import type { PieSlice } from 'lib/visualization/charts/types';
import { isValidQueryName } from 'container/QueryTable/Drilldown/drilldownUtils';
import type { BuilderQuery } from 'types/api/v5/queryRange';

import type { DrilldownClickPayload } from '../../types/drilldown';

import { getGroupByFilters } from './getGroupByFilters';
import { resolveDrilldownSignal } from './signal';

interface EnrichPieClickArgs {
	slice: PieSlice;
	/** Overrides the missing group-by keys recorded on the slice. */
	missingLabels?: string[];
	builderQueries: BuilderQuery[];
	coordinates: { x: number; y: number };
	/** Explorer time window — the panel's fetched window (pie slices have no clicked bucket). */
	timeRange?: { startTime: number; endTime: number };
}

/**
 * Constrains drilldown to the pie slice's group-by values, including missing values.
 * Returns `null` when the slice has no drillable query.
 */
export function enrichPieClick({
	slice,
	missingLabels = slice.missingLabels,
	builderQueries,
	coordinates,
	timeRange,
}: EnrichPieClickArgs): DrilldownClickPayload | null {
	const queryName = slice.queryName ?? '';
	if (!isValidQueryName(queryName)) {
		return null;
	}

	const builderQuery = builderQueries.find((query) => query.name === queryName);

	const filters = builderQuery
		? getGroupByFilters(slice.labels ?? {}, builderQuery, missingLabels)
		: [];
	return {
		coordinates,
		context: {
			queryName,
			signal: resolveDrilldownSignal(builderQuery),
			filters: filters,
			timeRange,
			label: slice.label,
			seriesColor: slice.color,
		},
	};
}
