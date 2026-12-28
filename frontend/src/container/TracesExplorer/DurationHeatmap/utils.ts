import type { Querybuildertypesv5TimeSeriesDataDTO } from 'api/generated/services/sigNoz.schemas';
import { REQUEST_TYPES } from 'api/v5/queryRange/constants';
import type {
	IBuilderQuery,
	Query,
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
	DURATION_HEATMAP_STEP_SECONDS,
} from './constants';

/** The query the list shows: the backend drops disabled queries and the list renders the first result. */
function getListQuery(query: Query): IBuilderQuery | undefined {
	return query.builder.queryData.find((queryData) => !queryData.disabled);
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
	if (stagedQuery && !getListQuery(stagedQuery)) {
		return 'Enable a query to see the duration heatmap.';
	}
	return 'No spans in this time range.';
}

/**
 * The list's query, sent alone with `duration_nano` as the bucketed field.
 * `null` when there is nothing to draw: no enabled query, or a trace operator,
 * which a heatmap request does not take.
 */
export function getDurationHeatmapQuery(
	stagedQuery: Query | null,
): Query | null {
	if (!stagedQuery || hasTraceOperator(stagedQuery)) {
		return null;
	}

	const listQuery = getListQuery(stagedQuery);
	if (!listQuery) {
		return null;
	}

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
					stepInterval: DURATION_HEATMAP_STEP_SECONDS,
					bucketOptions: DURATION_HEATMAP_BUCKET_OPTIONS,
				},
			],
			queryFormulas: [],
			queryTraceOperator: [],
		},
	};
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
