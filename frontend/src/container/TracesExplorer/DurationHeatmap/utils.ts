import type { Querybuildertypesv5TimeSeriesDataDTO } from 'api/generated/services/sigNoz.schemas';
import { REQUEST_TYPES } from 'api/v5/queryRange/constants';
import { convertFiltersToExpressionWithExistingQuery } from 'components/QueryBuilderV2/utils';
import { OPERATORS } from 'constants/queryBuilder';
import type { HeatmapBoxSelection } from 'lib/visualization/charts/types';
import type {
	IBuilderQuery,
	Query,
	TagFilterItem,
} from 'types/api/queryBuilder/queryBuilderData';
import type {
	DistributionData,
	QueryRangeResponseV5,
	RawData,
	ScalarData,
	TimeSeriesData,
} from 'types/api/v5/queryRange';

import {
	DURATION_FIELD,
	DURATION_HEATMAP_BUCKET_OPTIONS,
	DURATION_HEATMAP_STEP_LADDER_SECONDS,
	DURATION_HEATMAP_TARGET_COLUMNS,
} from './constants';

function getEnabledQueries(query: Query): IBuilderQuery[] {
	return query.builder.queryData.filter((queryData) => !queryData.disabled);
}

/** The payload drops a trace operator with an empty expression, so the list runs without it. */
function hasTraceOperator(query: Query | null): boolean {
	return !!query?.builder.queryTraceOperator?.some((traceOperator) =>
		traceOperator.expression.trim(),
	);
}

export function getDurationHeatmapEmptyMessage(
	stagedQuery: Query | null,
): string {
	if (hasTraceOperator(stagedQuery)) {
		return 'The duration heatmap does not support a trace operator yet.';
	}
	const enabledQueries = stagedQuery ? getEnabledQueries(stagedQuery) : [];
	if (stagedQuery && enabledQueries.length === 0) {
		return 'Enable a query to see the duration heatmap.';
	}
	if (enabledQueries.length > 1) {
		return 'The duration heatmap shows one query. Disable the others to see it.';
	}
	return 'No spans in this time range.';
}

/**
 * The list's query, sent alone with `duration_nano` as the bucketed field.
 * `null` unless exactly one query is enabled with no trace operator: a heatmap
 * request takes one enabled query and no trace operator.
 */
export function getDurationHeatmapQuery(
	stagedQuery: Query | null,
	stepSeconds: number,
): Query | null {
	if (!stagedQuery || hasTraceOperator(stagedQuery)) {
		return null;
	}

	const enabledQueries = getEnabledQueries(stagedQuery);
	if (enabledQueries.length !== 1) {
		return null;
	}
	const [listQuery] = enabledQueries;

	return {
		...stagedQuery,
		builder: {
			...stagedQuery.builder,
			queryData: [
				{
					...listQuery,
					aggregations: [{ expression: DURATION_FIELD }],
					groupBy: [],
					orderBy: [],
					having: { expression: '' },
					functions: [],
					selectColumns: [],
					limit: null,
					legend: '',
					stepInterval: stepSeconds,
					bucketOptions: DURATION_HEATMAP_BUCKET_OPTIONS,
				},
			],
			queryFormulas: [],
			queryTraceOperator: [],
		},
	};
}

/**
 * The smallest ladder step that keeps the range to about the target column
 * count. Always above the backend's floor of range / 1500, so it is never clamped.
 */
export function getDurationHeatmapStepSeconds(rangeSeconds: number): number {
	const idealStep = rangeSeconds / DURATION_HEATMAP_TARGET_COLUMNS;
	return (
		DURATION_HEATMAP_STEP_LADDER_SECONDS.find((step) => step >= idealStep) ??
		DURATION_HEATMAP_STEP_LADDER_SECONDS[
			DURATION_HEATMAP_STEP_LADDER_SECONDS.length - 1
		]
	);
}

type QueryRangeResult =
	| TimeSeriesData
	| ScalarData
	| RawData
	| DistributionData;

const isTimeSeriesData = (result: QueryRangeResult): result is TimeSeriesData =>
	'aggregations' in result;

export function getHeatmapResults(
	response: QueryRangeResponseV5 | undefined,
): Querybuildertypesv5TimeSeriesDataDTO[] {
	if (response?.type !== REQUEST_TYPES.HEATMAP) {
		return [];
	}
	const results: QueryRangeResult[] = response.data.results;
	return results.filter(isTimeSeriesData);
}

/**
 * Sets the selected duration range on the list query's filter, in place of the range
 * there already. An open side of the selection keeps its bound.
 */
export function applyDurationRange(
	query: Query,
	{ lowerBound, upperBound }: HeatmapBoxSelection,
): Query {
	const [listQuery] = getEnabledQueries(query);
	const expression = listQuery?.filter?.expression?.trim() ?? '';
	const items: TagFilterItem[] = [
		{ op: OPERATORS['>'], value: lowerBound },
		{ op: OPERATORS['<='], value: upperBound },
	].flatMap(({ op, value }) =>
		value === null
			? []
			: [{ id: op, key: { key: DURATION_FIELD, type: '' }, op, value }],
	);
	// The range is appended as is: after an unwrapped `a OR b` it would apply to `b` only.
	const needsParens = expression !== '' && !expression.includes(DURATION_FIELD);
	const { filter } = convertFiltersToExpressionWithExistingQuery(
		{ items, op: 'AND' },
		needsParens ? `(${expression})` : expression,
	);

	return {
		...query,
		builder: {
			...query.builder,
			queryData: query.builder.queryData.map((queryData) => ({
				...queryData,
				filter: queryData === listQuery ? filter : queryData.filter,
				// Reading the URL merges these back into the expression, which already
				// says it all.
				filters: { items: [], op: 'AND' },
			})),
		},
	};
}
