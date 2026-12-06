import { ATTRIBUTE_TYPES } from 'constants/queryBuilder';
import { extractQueryNamesFromExpression } from 'container/WidgetCard/utils';
import {
	DEFAULT_PERCENTILE,
	isLogsOrTraces,
} from 'lib/query/distributionField';
import type {
	IBuilderFormula,
	IBuilderQuery,
	Query,
} from 'types/api/queryBuilder/queryBuilderData';
import type {
	MetricAggregation,
	SpaceAggregation,
} from 'types/api/v5/queryRange';

const PERCENTILE_SPACE_AGGREGATIONS = new Set<SpaceAggregation>([
	'p50',
	'p75',
	'p90',
	'p95',
	'p99',
]);

const HISTOGRAM_ATTRIBUTE_TYPES = new Set<string>([
	ATTRIBUTE_TYPES.HISTOGRAM,
	ATTRIBUTE_TYPES.EXPONENTIAL_HISTOGRAM,
]);

/** What a bucket panel's cell or bar holds, and the one space aggregation it offers. */
const BUCKET_HISTOGRAM_SPACE_AGGREGATION = 'count';

/**
 * A bucket panel (heatmap, distribution) draws against one bucket axis, so the request
 * takes exactly one enabled output: the first enabled one it can draw (the first query
 * when none is). A formula reading a logs or traces query is refused, so it never
 * draws. The result keeps one signal, since the editor reads its controls off the
 * first query: a drawn logs or traces query stays alone, with no formula; a drawn
 * metric query or formula keeps the metric queries and formulas, the rest disabled,
 * and drops the logs and traces queries with the formulas that read them. The
 * per-kind cache restores whatever is dropped here if the panel switches back.
 *
 * Percentiles go the same way: a histogram bucket panel takes its axis from the `le`
 * labels, so a percentile draws what a count already draws, and the statement builder
 * sums the `le` counts either way.
 */
export function withSingleBucketQuery(
	builder: Query['builder'],
): Query['builder'] {
	const { queryData, queryFormulas } = builder;
	if (!queryData.length) {
		return builder;
	}

	const eventQueryNames = new Set(
		queryData
			.filter((query) => isLogsOrTraces(query.dataSource))
			.map((query) => query.queryName),
	);
	const readsEventQuery = (formula: IBuilderFormula): boolean =>
		extractQueryNamesFromExpression(formula.expression).some((name) =>
			eventQueryNames.has(name),
		);
	// With no metric query a formula has nothing to draw over, so a query is drawn.
	const hasMetricQuery = eventQueryNames.size < queryData.length;
	const outputs = [
		...queryData.map((query) => ({ disabled: query.disabled, isDrawable: true })),
		...queryFormulas.map((formula) => ({
			disabled: formula.disabled,
			isDrawable: hasMetricQuery && !readsEventQuery(formula),
		})),
	];
	const keptIndex = Math.max(
		0,
		outputs.findIndex((output) => output.isDrawable && !output.disabled),
	);
	const keptQuery = queryData[keptIndex];
	const keptFormula = queryFormulas[keptIndex - queryData.length];

	if (keptQuery && isLogsOrTraces(keptQuery.dataSource)) {
		return {
			...builder,
			queryData: [withBucketCount({ ...keptQuery, disabled: false })],
			queryFormulas: [],
		};
	}

	// Only the drawn query takes its axis from `le`; a disabled formula input still
	// runs as a time series, where its percentile means what it says.
	return {
		...builder,
		queryData: queryData
			.filter((query) => !isLogsOrTraces(query.dataSource))
			.map((query) =>
				query === keptQuery
					? withBucketCount({ ...query, disabled: false })
					: { ...query, disabled: true },
			),
		queryFormulas: queryFormulas
			.filter((formula) => !readsEventQuery(formula))
			.map((formula) => ({ ...formula, disabled: formula !== keptFormula })),
	};
}

function withBucketCount(query: IBuilderQuery): IBuilderQuery {
	return {
		...query,
		spaceAggregation: withoutPercentile(query.spaceAggregation),
		aggregations: query.aggregations?.map((aggregation) => ({
			...aggregation,
			spaceAggregation: withoutPercentile(
				(aggregation as MetricAggregation).spaceAggregation,
			),
		})) as IBuilderQuery['aggregations'],
	};
}

/**
 * A bucket panel takes one enabled query on every tab: the first enabled one (the first
 * when none is), enabled. The per-kind cache restores the rest.
 */
export function withSingleEnabledQuery<T extends { disabled: boolean }>(
	queries: T[],
): T[] {
	const kept = queries.find((query) => !query.disabled) ?? queries[0];
	return kept ? [{ ...kept, disabled: false }] : queries;
}

/** Cast because the substitute is a `SpaceAggregation` whichever of its callers `T` came from. */
function withoutPercentile<T extends string | undefined>(
	spaceAggregation: T,
): T {
	return (
		PERCENTILE_SPACE_AGGREGATIONS.has(spaceAggregation as SpaceAggregation)
			? BUCKET_HISTOGRAM_SPACE_AGGREGATION
			: spaceAggregation
	) as T;
}

/**
 * Undoes the count above: every other kind offers a histogram metric percentiles alone,
 * so a count carried out of a bucket panel would sit in the selector with no option
 * behind it. Other metric types are left alone — count is a real choice for a sum or a
 * gauge.
 */
export function withPercentileHistogramAggregation(
	builder: Query['builder'],
): Query['builder'] {
	return {
		...builder,
		queryData: builder.queryData.map((queryData) => {
			if (
				!HISTOGRAM_ATTRIBUTE_TYPES.has(queryData.aggregateAttribute?.type ?? '')
			) {
				return queryData;
			}

			return {
				...queryData,
				spaceAggregation: withoutCount(queryData.spaceAggregation),
				aggregations: queryData.aggregations?.map((aggregation) => ({
					...aggregation,
					spaceAggregation: withoutCount(
						(aggregation as MetricAggregation).spaceAggregation,
					),
				})) as IBuilderQuery['aggregations'],
			};
		}),
	};
}

function withoutCount<T extends string | undefined>(spaceAggregation: T): T {
	return (
		spaceAggregation === BUCKET_HISTOGRAM_SPACE_AGGREGATION
			? DEFAULT_PERCENTILE
			: spaceAggregation
	) as T;
}
