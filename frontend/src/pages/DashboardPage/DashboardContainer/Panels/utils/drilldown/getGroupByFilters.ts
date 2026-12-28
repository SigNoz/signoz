import { negateOperator, OPERATORS } from 'constants/antlrQueryConstants';
import {
	type FilterData,
	getFiltersFromMetric,
} from 'container/QueryTable/Drilldown/drilldownUtils';
import type { BuilderQuery } from 'types/api/v5/queryRange';

/** Keeps to the rows that have no value for `key`. */
export const getMissingKeyFilter = (key: string): FilterData => ({
	filterKey: key,
	filterValue: '',
	operator: negateOperator(OPERATORS.EXISTS),
});

/**
 * Equality filters for the clicked series/slice, restricted to the query's group-by dimensions.
 * `labels` also carry a display-only legend backfill (`{queryName: queryName}` when ungrouped, see
 * `resolveLegendAndLabels`); intersecting with group-by drops it so `filters` stays empty when
 * ungrouped, matching V1. `missingKeys` are group-by keys the row has no value for, filtered as
 * `NOT EXISTS` so the drilldown keeps to the clicked group.
 */
export function getGroupByFilters(
	labels: Record<string, string>,
	builderQuery: BuilderQuery,
	missingKeys: string[] = [],
): FilterData[] {
	const groupByKeys = new Set(
		(builderQuery.groupBy ?? []).map((group) => group.name),
	);
	if (groupByKeys.size === 0) {
		return [];
	}
	return [
		...getFiltersFromMetric(labels),
		...missingKeys.map(getMissingKeyFilter),
	].filter((filter) => groupByKeys.has(filter.filterKey));
}
