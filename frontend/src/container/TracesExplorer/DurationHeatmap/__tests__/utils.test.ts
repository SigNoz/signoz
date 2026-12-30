import { prepareQueryRangePayloadV5 } from 'api/v5/queryRange/prepareQueryRangePayloadV5';
import {
	initialQueriesMap,
	initialQueryBuilderFormTraceOperatorValues,
	PANEL_TYPES,
} from 'constants/queryBuilder';
import type { HeatmapBoxSelection } from 'lib/visualization/charts/types';
import type {
	IBuilderQuery,
	Query,
} from 'types/api/queryBuilder/queryBuilderData';
import type {
	QueryRangeResponseV5,
	TimeSeriesData,
} from 'types/api/v5/queryRange';

import {
	applyDurationRange,
	getDurationHeatmapEmptyMessage,
	getDurationHeatmapQuery,
	getDurationHeatmapStepSeconds,
	getHeatmapResults,
} from '../utils';

const STEP_SECONDS = 60;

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
			STEP_SECONDS,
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
			bucketOptions: { kind: 'log', spec: { scale: -1 } },
		});
		expect(query?.builder.queryFormulas).toStrictEqual([]);
	});

	it('uses the enabled query when the others are disabled', () => {
		const query = getDurationHeatmapQuery(
			stagedQuery([tracesQuery('A', { disabled: true }), tracesQuery('B')]),
			STEP_SECONDS,
		);

		expect(query?.builder.queryData.map((q) => q.queryName)).toStrictEqual(['B']);
	});

	it('returns null when more than one query is enabled', () => {
		expect(
			getDurationHeatmapQuery(
				stagedQuery([tracesQuery('A'), tracesQuery('B')]),
				STEP_SECONDS,
			),
		).toBeNull();
	});

	it('returns null when every query is disabled', () => {
		expect(
			getDurationHeatmapQuery(
				stagedQuery([tracesQuery('A', { disabled: true })]),
				STEP_SECONDS,
			),
		).toBeNull();
	});

	it('returns null when a trace operator is set', () => {
		const query = stagedQuery([tracesQuery('A'), tracesQuery('B')]);
		query.builder.queryTraceOperator = [
			{ ...initialQueryBuilderFormTraceOperatorValues, expression: 'A => B' },
		];

		expect(getDurationHeatmapQuery(query, STEP_SECONDS)).toBeNull();
	});

	it('ignores a trace operator with no expression, as the list does', () => {
		const query = stagedQuery([
			tracesQuery('A'),
			tracesQuery('B', { disabled: true }),
		]);
		query.builder.queryTraceOperator = [
			{ ...initialQueryBuilderFormTraceOperatorValues, expression: ' ' },
		];

		expect(
			getDurationHeatmapQuery(query, STEP_SECONDS)?.builder.queryData,
		).toHaveLength(1);
	});
});

describe('getDurationHeatmapStepSeconds', () => {
	it.each([
		['5 minutes', 5 * 60, 5],
		['15 minutes', 15 * 60, 10],
		['1 hour', 60 * 60, 30],
		['6 hours', 6 * 60 * 60, 180],
		['1 day', 24 * 60 * 60, 900],
		['7 days', 7 * 24 * 60 * 60, 7200],
		['30 days', 30 * 24 * 60 * 60, 21600],
		['1 year', 365 * 24 * 60 * 60, 86400],
	])('keeps %s to about 120 columns', (_range, rangeSeconds, step) => {
		expect(getDurationHeatmapStepSeconds(rangeSeconds)).toBe(step);
	});
});

describe('getDurationHeatmapQuery in the request payload', () => {
	it('sends duration buckets on the given column width', () => {
		const query = getDurationHeatmapQuery(
			stagedQuery([tracesQuery('A')]),
			STEP_SECONDS,
		);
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
			bucketOptions: { kind: 'log', spec: { scale: -1 } },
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
			'No spans match this query in the selected time range.',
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

describe('applyDurationRange', () => {
	function applyTo(
		expression: string,
		selection: HeatmapBoxSelection,
	): string | undefined {
		const query = stagedQuery([tracesQuery('A', { filter: { expression } })]);
		return applyDurationRange(query, selection).builder.queryData[0].filter
			?.expression;
	}

	const range: HeatmapBoxSelection = {
		startTime: 0,
		endTime: 1,
		lowerBound: 1000,
		upperBound: 4000,
	};
	const APPLIED = 'duration_nano > 1000 AND duration_nano <= 4000';

	it.each([
		['', APPLIED],
		["name = 'x'", `(name = 'x') ${APPLIED}`],
		["a = '1' OR b = '2'", `(a = '1' OR b = '2') ${APPLIED}`],
	])('adds the range to %p', (expression, expected) => {
		expect(applyTo(expression, range)).toBe(expected);
	});

	it('leaves the filter of a disabled query as it was', () => {
		const query = stagedQuery([
			tracesQuery('A', { filter: { expression: "name = 'a'" }, disabled: true }),
			tracesQuery('B', { filter: { expression: "name = 'b'" } }),
		]);

		const { queryData } = applyDurationRange(query, range).builder;

		expect(queryData.map(({ filter }) => filter?.expression)).toStrictEqual([
			"name = 'a'",
			`(name = 'b') ${APPLIED}`,
		]);
	});

	it.each([
		[{ lowerBound: 2000, upperBound: 3000 }, 2000, 3000],
		[{ lowerBound: 2000, upperBound: null }, 2000, 4000],
		[{ lowerBound: null, upperBound: 3000 }, 1000, 3000],
	])('keeps one min and one max on a later drag: %j', (bounds, lower, upper) => {
		const first = applyTo("a = '1' OR b = '2'", range) ?? '';

		expect(applyTo(first, { ...range, ...bounds })).toBe(
			`(a = '1' OR b = '2') duration_nano > ${lower} AND duration_nano <= ${upper}`,
		);
	});
});
