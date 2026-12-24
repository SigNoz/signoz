import { UpdateMetricMetadataMutationBody } from 'api/generated/services/metrics';
import { MetricsexplorertypesMetricMetadataDTO } from 'api/generated/services/sigNoz.schemas';
import { mapMetricUnitToUniversalUnit } from 'components/YAxisUnitSelector/utils';
import { getMetricNameForQuery } from 'container/QueryBuilder/filters/utils';
import { useGetMultipleMetrics } from 'hooks/metricsExplorer/useGetMultipleMetrics';
import { IBuilderQuery, Query } from 'types/api/queryBuilder/queryBuilderData';
import { v4 as uuid } from 'uuid';

import { determineIsMonotonic } from '../MetricDetails/utils';

/** A query opened from a dashboard names its metric only in the aggregation. */
const getChartMetricName = (query: IBuilderQuery): string | undefined =>
	query.aggregateAttribute?.key || getMetricNameForQuery(query);

/** Which metric a split chart draws, or -1 for a formula's. Disabled queries have no chart, so positions differ. */
export const getSplitChartMetricIndex = (
	{ builder: { queryData, queryFormulas } }: Query,
	metricNames: string[],
): number =>
	queryFormulas.length > 0
		? -1
		: metricNames.indexOf(getChartMetricName(queryData[0]) ?? '');

/**
 * Split a query with multiple queryData to multiple distinct queries, each with a single queryData.
 * @param query - The query to split
 * @param units - The units of the metrics, can be undefined if the metric has no unit
 * @returns The split queries
 */
export const splitQueryIntoOneChartPerQuery = (
	query: Query,
	metricNames: string[],
	units: (string | undefined)[],
): Query[] => {
	const queries: Query[] = [];

	query.builder.queryData.forEach((currentQuery) => {
		// Only feeds a formula; the backend rejects a request of disabled queries alone.
		if (currentQuery.disabled) {
			return;
		}
		const metricName = getChartMetricName(currentQuery);
		if (metricName) {
			const metricIndex = metricNames.indexOf(metricName);
			const unit = metricIndex >= 0 ? units[metricIndex] : undefined;
			const newQuery = {
				...query,
				id: uuid(),
				builder: {
					...query.builder,
					queryData: [currentQuery],
					queryFormulas: [],
				},
				unit,
			};
			queries.push(newQuery);
		}
	});

	query.builder.queryFormulas.forEach((currentFormula) => {
		const newQuery = {
			...query,
			id: uuid(),
			builder: {
				...query.builder,
				queryFormulas: [currentFormula],
				queryData: query.builder.queryData.map((currentQuery) => ({
					...currentQuery,
					disabled: true,
				})),
			},
		};
		queries.push(newQuery);
	});

	return queries;
};

/**
 * Hook to get data for multiple metrics with a synchronous loading and error state
 * @param metricNames - The names of the metrics to get
 * @param isEnabled - Whether the hook is enabled
 * @returns The loading state, the metrics data, and the error state
 */
export function useGetMetrics(
	metricNames: string[],
	isEnabled = true,
): {
	isLoading: boolean;
	isError: boolean;
	metrics: (MetricsexplorertypesMetricMetadataDTO | undefined)[];
} {
	const metricsData = useGetMultipleMetrics(metricNames, {
		enabled: metricNames.length > 0 && isEnabled,
	});
	return {
		isLoading: metricsData.some((metric) => metric.isLoading),
		metrics: metricsData.map((metric) => metric.data?.data),
		isError: metricsData.some((metric) => metric.isError),
	};
}

/**
 * To get the units of the metrics in the universal unit standard.
 * If the unit is not known to the universal unit mapper, it will return the unit as is.
 * @param metrics - The metrics to get the units for
 * @returns The units of the metrics, can be undefined if the metric has no unit
 */
export function getMetricUnits(
	metrics: (MetricsexplorertypesMetricMetadataDTO | undefined)[],
): (string | undefined)[] {
	return metrics
		.map((metric) => metric?.unit)
		.map((unit) => mapMetricUnitToUniversalUnit(unit) || undefined);
}

export function buildUpdateMetricYAxisUnitPayload(
	metricName: string,
	metric: MetricsexplorertypesMetricMetadataDTO,
	yAxisUnit: string,
): UpdateMetricMetadataMutationBody {
	return {
		metricName,
		type: metric.type,
		description: metric.description,
		unit: yAxisUnit || '',
		temporality: metric.temporality,
		isMonotonic: determineIsMonotonic(metric?.type, metric?.temporality),
	};
}
