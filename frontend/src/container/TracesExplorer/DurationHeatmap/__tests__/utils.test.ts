import { prepareQueryRangePayloadV5 } from 'api/v5/queryRange/prepareQueryRangePayloadV5';
import {
	initialQueriesMap,
	initialQueryBuilderFormTraceOperatorValues,
	PANEL_TYPES,
} from 'constants/queryBuilder';
import type {
	IBuilderQuery,
	Query,
} from 'types/api/queryBuilder/queryBuilderData';
import type {
	QueryRangeResponseV5,
	TimeSeriesData,
} from 'types/api/v5/queryRange';

import {
	getDurationHeatmapEmptyMessage,
	getDurationHeatmapQuery,
	getHeatmapResults,
} from '../utils';

function tracesQuery(
	name: string,
	overrides: Partial<IBuilderQuery> = {},
): IBuilderQuery {
	return {
		...initialQueriesMap.traces.builder.queryData[0],
		queryName: name,
		expression: name,
		...overrides,
	};
}

function stagedQuery(queryData: IBuilderQuery[]): Query {
	return {
		...initialQueriesMap.traces,
		builder: {
			...initialQueriesMap.traces.builder,
			queryData,
		},
	};
}

describe('getDurationHeatmapQuery', () => {
	it('sends the list query alone, bucketing duration_nano', () => {
		const query = getDurationHeatmapQuery(
			stagedQuery([
				tracesQuery('A', {
					filter: { expression: "service.name = 'frontend'" },
					groupBy: [{ key: 'service.name', dataType: undefined, type: '' }],
					orderBy: [{ columnName: 'timestamp', order: 'desc' }],
					limit: 100,
				}),
			]),
		);

		expect(query?.builder.queryData).toHaveLength(1);
		expect(query?.builder.queryData[0]).toMatchObject({
			queryName: 'A',
			aggregations: [{ expression: 'duration_nano' }],
			filter: { expression: "service.name = 'frontend'" },
			groupBy: [],
			orderBy: [],
			limit: null,
			stepInterval: 60,
			bucketOptions: { kind: 'log', spec: { scale: 0 } },
		});
		expect(query?.builder.queryFormulas).toStrictEqual([]);
	});

	it('uses the enabled query when the others are disabled', () => {
		const query = getDurationHeatmapQuery(
			stagedQuery([tracesQuery('A', { disabled: true }), tracesQuery('B')]),
		);

		expect(query?.builder.queryData.map((q) => q.queryName)).toStrictEqual(['B']);
	});

	it('returns null when more than one query is enabled', () => {
		expect(
			getDurationHeatmapQuery(stagedQuery([tracesQuery('A'), tracesQuery('B')])),
		).toBeNull();
	});

	it('returns null when every query is disabled', () => {
		expect(
			getDurationHeatmapQuery(stagedQuery([tracesQuery('A', { disabled: true })])),
		).toBeNull();
	});

	it('returns null when a trace operator is set', () => {
		const query = stagedQuery([tracesQuery('A'), tracesQuery('B')]);
		query.builder.queryTraceOperator = [
			{ ...initialQueryBuilderFormTraceOperatorValues, expression: 'A => B' },
		];

		expect(getDurationHeatmapQuery(query)).toBeNull();
	});

	it('ignores a trace operator with no expression, as the list does', () => {
		const query = stagedQuery([
			tracesQuery('A'),
			tracesQuery('B', { disabled: true }),
		]);
		query.builder.queryTraceOperator = [
			{ ...initialQueryBuilderFormTraceOperatorValues, expression: ' ' },
		];

		expect(getDurationHeatmapQuery(query)?.builder.queryData).toHaveLength(1);
	});
});

describe('getDurationHeatmapQuery in the request payload', () => {
	it('sends duration buckets on one-minute columns', () => {
		const query = getDurationHeatmapQuery(stagedQuery([tracesQuery('A')]));
		if (!query) {
			throw new Error('expected a heatmap query');
		}

		const { queryPayload } = prepareQueryRangePayloadV5({
			query,
			graphType: PANEL_TYPES.HEATMAP,
			selectedTime: 'GLOBAL_TIME',
			start: 1_700_000_000_000,
			end: 1_700_003_600_000,
		});

		expect(queryPayload.requestType).toBe('heatmap');
		expect(queryPayload.compositeQuery.queries).toHaveLength(1);
		expect(queryPayload.compositeQuery.queries[0].spec).toMatchObject({
			signal: 'traces',
			stepInterval: 60,
			bucketOptions: { kind: 'log', spec: { scale: 0 } },
			aggregations: [{ expression: 'duration_nano' }],
		});
	});
});

describe('getDurationHeatmapEmptyMessage', () => {
	it('names the trace operator', () => {
		const query = stagedQuery([tracesQuery('A'), tracesQuery('B')]);
		query.builder.queryTraceOperator = [
			{ ...initialQueryBuilderFormTraceOperatorValues, expression: 'A => B' },
		];

		expect(getDurationHeatmapEmptyMessage(query)).toBe(
			'The duration heatmap does not support a trace operator yet.',
		);
	});

	it('asks for an enabled query when every query is disabled', () => {
		const query = stagedQuery([tracesQuery('A', { disabled: true })]);

		expect(getDurationHeatmapEmptyMessage(query)).toBe(
			'Enable a query to see the duration heatmap.',
		);
	});

	it('asks to keep one query when more than one is enabled', () => {
		const query = stagedQuery([tracesQuery('A'), tracesQuery('B')]);

		expect(getDurationHeatmapEmptyMessage(query)).toBe(
			'The duration heatmap shows one query. Disable the others to see it.',
		);
	});

	it('reports no spans otherwise', () => {
		expect(getDurationHeatmapEmptyMessage(stagedQuery([tracesQuery('A')]))).toBe(
			'No spans in this time range.',
		);
	});
});

describe('getHeatmapResults', () => {
	const timeSeries: TimeSeriesData = {
		queryName: 'A',
		aggregations: [
			{ index: 0, alias: '', meta: { buckets: [1, 2] }, series: [] },
		],
	};

	function response(type: QueryRangeResponseV5['type']): QueryRangeResponseV5 {
		return {
			type,
			data: { results: [timeSeries] },
			meta: { rowsScanned: 0, bytesScanned: 0, durationMs: 0, stepIntervals: {} },
		};
	}

	it('returns the results of a heatmap response', () => {
		expect(getHeatmapResults(response('heatmap'))).toStrictEqual([timeSeries]);
	});

	it('ignores a response of another type', () => {
		expect(getHeatmapResults(response('time_series'))).toStrictEqual([]);
		expect(getHeatmapResults(undefined)).toStrictEqual([]);
	});
});
