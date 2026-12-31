import { Querybuildertypesv5AggregateOverDTO } from 'api/generated/services/sigNoz.schemas';
import {
	initialQueryBuilderFormValuesMap,
	PANEL_TYPES,
} from 'constants/queryBuilder';
import { GetQueryResultsProps } from 'lib/dashboard/getQueryResults';
import { DataTypes } from 'types/api/queryBuilder/queryAutocompleteResponse';
import {
	IBuilderFormula,
	IBuilderQuery,
} from 'types/api/queryBuilder/queryBuilderData';
import {
	ClickHouseQuery,
	LogAggregation,
	LogBuilderQuery,
	MetricBuilderQuery,
	PromQuery,
	QueryBuilderFormula as V5QueryBuilderFormula,
	QueryEnvelope,
	QueryRangePayloadV5,
	RequestType,
} from 'types/api/v5/queryRange';
import { EQueryType } from 'types/common/dashboard';
import { DataSource, ReduceOperators } from 'types/common/queryBuilder';

import {
	convertBuilderQueriesToV5,
	createAggregation,
	mapPanelTypeToRequestType,
	prepareQueryRangePayloadV5,
} from './prepareQueryRangePayloadV5';

jest.mock('lib/getStartEndRangeTime', () => ({
	__esModule: true,
	default: jest.fn(() => ({ start: '100', end: '200' })),
}));

describe('prepareQueryRangePayloadV5', () => {
	const start = 1_710_000_000; // seconds
	const end = 1_710_000_600; // seconds

	const baseBuilderQuery = (
		overrides?: Partial<IBuilderQuery>,
	): IBuilderQuery => ({
		queryName: 'A',
		dataSource: DataSource.METRICS,
		aggregations: [
			{
				metricName: 'cpu_usage',
				temporality: '',
				timeAggregation: 'sum',
				spaceAggregation: 'avg',
				reduceTo: ReduceOperators.AVG,
			},
		],
		timeAggregation: 'sum',
		spaceAggregation: 'avg',
		temporality: '',
		functions: [
			{
				name: 'timeShift',
				args: [{ value: '5m' }],
			},
		],
		filter: { expression: '' },
		filters: { items: [], op: 'AND' },
		groupBy: [],
		expression: 'A',
		disabled: false,
		having: [],
		limit: null,
		stepInterval: 600,
		orderBy: [],
		reduceTo: ReduceOperators.AVG,
		legend: 'Legend A',
		...overrides,
	});

	const baseFormula = (
		overrides?: Partial<IBuilderFormula>,
	): IBuilderFormula => ({
		expression: 'A + 1',
		disabled: false,
		queryName: 'F1',
		legend: 'Formula Legend',
		limit: undefined,
		having: [],
		stepInterval: undefined,
		orderBy: [],
		...overrides,
	});

	it('builds payload for builder queries with formulas and variables', () => {
		const props: GetQueryResultsProps = {
			query: {
				queryType: EQueryType.QUERY_BUILDER,
				id: 'q1',
				unit: undefined,
				promql: [],
				clickhouse_sql: [],
				builder: {
					queryData: [baseBuilderQuery()],
					queryFormulas: [baseFormula()],
					queryTraceOperator: [],
				},
			},
			graphType: PANEL_TYPES.TIME_SERIES,
			selectedTime: 'GLOBAL_TIME',
			start,
			end,
			variables: { svc: 'api', count: 5, flag: true },
			fillGaps: true,
		};

		const result = prepareQueryRangePayloadV5(props);

		expect(result).toStrictEqual(
			expect.objectContaining({
				legendMap: { A: 'Legend A', F1: 'Formula Legend' },
				queryPayload: expect.objectContaining({
					compositeQuery: expect.objectContaining({
						queries: expect.arrayContaining([
							expect.objectContaining({
								type: 'builder_query',
								spec: expect.objectContaining({
									name: 'A',
									signal: 'metrics',
									stepInterval: 600,
									functions: [{ name: 'timeShift', args: [{ value: '5m' }] }],
									aggregations: [
										expect.objectContaining({
											metricName: 'cpu_usage',
											timeAggregation: 'sum',
											spaceAggregation: 'avg',
											reduceTo: undefined,
										}),
									],
								}),
							}),
							expect.objectContaining({
								type: 'builder_formula',
								spec: expect.objectContaining({
									name: 'F1',
									expression: 'A + 1',
									legend: 'Formula Legend',
								}),
							}),
						]),
					}),
					requestType: 'time_series',
					formatOptions: expect.objectContaining({
						formatTableResultForUI: false,
						fillGaps: true,
					}),
					start: start * 1000,
					end: end * 1000,
					variables: expect.objectContaining({
						svc: { value: 'api' },
						count: { value: 5 },
						flag: { value: true },
					}),
				}),
			}),
		);

		// Legend map combines builder and formulas
		expect(result.legendMap).toStrictEqual({
			A: 'Legend A',
			F1: 'Formula Legend',
		});

		const payload: QueryRangePayloadV5 = result.queryPayload;

		expect(payload.schemaVersion).toBe('v1');
		expect(payload.start).toBe(start * 1000);
		expect(payload.end).toBe(end * 1000);
		expect(payload.requestType).toBe('time_series');
		expect(payload.formatOptions?.formatTableResultForUI).toBe(false);
		expect(payload.formatOptions?.fillGaps).toBe(true);

		// Variables mapped as { key: { value } }
		expect(payload.variables).toStrictEqual({
			svc: { value: 'api', type: undefined },
			count: { value: 5, type: undefined },
			flag: { value: true, type: undefined },
		});

		// Queries include one builder_query and one builder_formula
		expect(payload.compositeQuery.queries).toHaveLength(2);

		const builderQuery = payload.compositeQuery.queries.find(
			(q) => q.type === 'builder_query',
		) as QueryEnvelope;
		const builderSpec = builderQuery.spec as MetricBuilderQuery;
		expect(builderSpec.name).toBe('A');
		expect(builderSpec.signal).toBe('metrics');
		expect(builderSpec.aggregations?.[0]).toMatchObject({
			metricName: 'cpu_usage',
			timeAggregation: 'sum',
			spaceAggregation: 'avg',
		});
		// reduceTo should not be present for non-scalar panels
		expect(builderSpec.aggregations?.[0].reduceTo).toBeUndefined();
		// functions should be preserved/normalized
		expect(builderSpec.functions?.[0]?.name).toBe('timeShift');

		const formulaQuery = payload.compositeQuery.queries.find(
			(q) => q.type === 'builder_formula',
		) as QueryEnvelope;
		const formulaSpec = formulaQuery.spec as V5QueryBuilderFormula;
		expect(formulaSpec.name).toBe('F1');
		expect(formulaSpec.expression).toBe('A + 1');
		expect(formulaSpec.legend).toBe('Formula Legend');
	});

	it('builds payload for PromQL queries and respects originalGraphType for formatting', () => {
		const props: GetQueryResultsProps = {
			query: {
				queryType: EQueryType.PROM,
				id: 'q2',
				unit: undefined,
				promql: [
					{
						name: 'A',
						query: 'up',
						disabled: false,
						legend: 'LP',
					},
				],
				clickhouse_sql: [],
				builder: { queryData: [], queryFormulas: [], queryTraceOperator: [] },
			},
			graphType: PANEL_TYPES.TIME_SERIES,
			originalGraphType: PANEL_TYPES.TABLE,
			selectedTime: 'GLOBAL_TIME',
			start,
			end,
		};

		const result = prepareQueryRangePayloadV5(props);

		expect(result).toStrictEqual(
			expect.objectContaining({
				legendMap: { A: 'LP' },
				queryPayload: expect.objectContaining({
					compositeQuery: expect.objectContaining({
						queries: [
							{
								type: 'promql',
								spec: expect.objectContaining({
									name: 'A',
									query: 'up',
									legend: 'LP',
									stats: false,
								}),
							},
						],
					}),
					requestType: 'time_series',
					formatOptions: expect.objectContaining({
						formatTableResultForUI: true,
						fillGaps: false,
					}),
					start: start * 1000,
					end: end * 1000,
					variables: {},
				}),
			}),
		);

		expect(result.legendMap).toStrictEqual({ A: 'LP' });

		const payload: QueryRangePayloadV5 = result.queryPayload;
		expect(payload.requestType).toBe('time_series');
		expect(payload.formatOptions?.formatTableResultForUI).toBe(true);
		expect(payload.compositeQuery.queries).toHaveLength(1);

		const prom = payload.compositeQuery.queries[0];
		expect(prom.type).toBe('promql');
		const promSpec = prom.spec as PromQuery;
		expect(promSpec.name).toBe('A');
		expect(promSpec.query).toBe('up');
		expect(promSpec.legend).toBe('LP');
		expect(promSpec.stats).toBe(false);
	});

	it('builds payload for ClickHouse queries and maps requestType from panel', () => {
		const props: GetQueryResultsProps = {
			query: {
				queryType: EQueryType.CLICKHOUSE,
				id: 'q3',
				unit: undefined,
				promql: [],
				clickhouse_sql: [
					{
						name: 'Q',
						query: 'SELECT 1',
						disabled: false,
						legend: 'LC',
					},
				],
				builder: { queryData: [], queryFormulas: [], queryTraceOperator: [] },
			},
			graphType: PANEL_TYPES.TABLE,
			selectedTime: 'GLOBAL_TIME',
			start,
			end,
		};

		const result = prepareQueryRangePayloadV5(props);

		expect(result).toStrictEqual(
			expect.objectContaining({
				legendMap: { Q: 'LC' },
				queryPayload: expect.objectContaining({
					compositeQuery: expect.objectContaining({
						queries: [
							{
								type: 'clickhouse_sql',
								spec: expect.objectContaining({
									name: 'Q',
									query: 'SELECT 1',
									legend: 'LC',
								}),
							},
						],
					}),
					requestType: 'scalar',
					formatOptions: expect.objectContaining({
						formatTableResultForUI: true,
						fillGaps: false,
					}),
					start: start * 1000,
					end: end * 1000,
					variables: {},
				}),
			}),
		);

		expect(result.legendMap).toStrictEqual({ Q: 'LC' });

		const payload: QueryRangePayloadV5 = result.queryPayload;
		expect(payload.requestType).toBe('scalar');
		expect(payload.compositeQuery.queries).toHaveLength(1);
		const ch = payload.compositeQuery.queries[0];
		expect(ch.type).toBe('clickhouse_sql');
		const chSpec = ch.spec as ClickHouseQuery;
		expect(chSpec.name).toBe('Q');
		expect(chSpec.query).toBe('SELECT 1');
		expect(chSpec.legend).toBe('LC');
	});

	it('uses getStartEndRangeTime when start/end are not provided', () => {
		const props: GetQueryResultsProps = {
			query: {
				queryType: EQueryType.QUERY_BUILDER,
				id: 'q4',
				unit: undefined,
				promql: [],
				clickhouse_sql: [],
				builder: { queryData: [], queryFormulas: [], queryTraceOperator: [] },
			},
			graphType: PANEL_TYPES.TIME_SERIES,
			selectedTime: 'GLOBAL_TIME',
		};

		const result = prepareQueryRangePayloadV5(props);

		expect(result).toStrictEqual(
			expect.objectContaining({
				legendMap: {},
				queryPayload: expect.objectContaining({
					compositeQuery: { queries: [] },
					requestType: 'time_series',
					formatOptions: expect.objectContaining({
						formatTableResultForUI: false,
						fillGaps: false,
					}),
					start: 100 * 1000,
					end: 200 * 1000,
					variables: {},
				}),
			}),
		);

		const payload: QueryRangePayloadV5 = result.queryPayload;
		expect(payload.start).toBe(100 * 1000);
		expect(payload.end).toBe(200 * 1000);
	});

	it('includes reduceTo for metrics in scalar panels (TABLE)', () => {
		const props: GetQueryResultsProps = {
			query: {
				queryType: EQueryType.QUERY_BUILDER,
				id: 'q5',
				unit: undefined,
				promql: [],
				clickhouse_sql: [],
				builder: {
					queryData: [baseBuilderQuery()],
					queryFormulas: [],
					queryTraceOperator: [],
				},
			},
			graphType: PANEL_TYPES.TABLE,
			selectedTime: 'GLOBAL_TIME',
			start,
			end,
		};

		const result = prepareQueryRangePayloadV5(props);

		expect(result).toStrictEqual(
			expect.objectContaining({
				legendMap: { A: 'Legend A' },
				queryPayload: expect.objectContaining({
					compositeQuery: expect.objectContaining({
						queries: [
							{
								type: 'builder_query',
								spec: expect.objectContaining({
									name: 'A',
									signal: 'metrics',
									stepInterval: 600,
									functions: [{ name: 'timeShift', args: [{ value: '5m' }] }],
									aggregations: [
										expect.objectContaining({
											metricName: 'cpu_usage',
											timeAggregation: 'sum',
											spaceAggregation: 'avg',
											reduceTo: ReduceOperators.AVG,
											temporality: undefined,
										}),
									],
								}),
							},
						],
					}),
					requestType: 'scalar',
					formatOptions: expect.objectContaining({
						formatTableResultForUI: true,
						fillGaps: false,
					}),
					start: start * 1000,
					end: end * 1000,
					variables: {},
				}),
			}),
		);

		const payload: QueryRangePayloadV5 = result.queryPayload;
		const builderQuery = payload.compositeQuery.queries.find(
			(q) => q.type === 'builder_query',
		) as QueryEnvelope;
		const builderSpec = builderQuery.spec as MetricBuilderQuery;
		expect(builderSpec.aggregations?.[0].reduceTo).toBe('avg');
	});

	it('omits aggregations for raw request type (LIST panel)', () => {
		const logAgg: LogAggregation[] = [{ expression: 'count()' }];
		const logsQuery = baseBuilderQuery({
			dataSource: DataSource.LOGS,
			aggregations: logAgg,
			cursor: 'page-two',
		} as Partial<IBuilderQuery>);

		const props: GetQueryResultsProps = {
			query: {
				queryType: EQueryType.QUERY_BUILDER,
				id: 'q6',
				unit: undefined,
				promql: [],
				clickhouse_sql: [],
				builder: {
					queryData: [logsQuery],
					queryFormulas: [],
					queryTraceOperator: [],
				},
			},
			graphType: PANEL_TYPES.LIST,
			selectedTime: 'GLOBAL_TIME',
			start,
			end,
		};

		const result = prepareQueryRangePayloadV5(props);

		expect(result).toStrictEqual(
			expect.objectContaining({
				legendMap: { A: 'Legend A' },
				queryPayload: expect.objectContaining({
					compositeQuery: expect.objectContaining({
						queries: [
							{
								type: 'builder_query',
								spec: expect.objectContaining({
									name: 'A',
									signal: 'logs',
									stepInterval: 600,
									functions: [{ name: 'timeShift', args: [{ value: '5m' }] }],
									aggregations: undefined,
									cursor: 'page-two',
								}),
							},
						],
					}),
					requestType: 'raw',
					formatOptions: expect.objectContaining({
						formatTableResultForUI: false,
						fillGaps: false,
					}),
					start: start * 1000,
					end: end * 1000,
					variables: {},
				}),
			}),
		);

		const payload: QueryRangePayloadV5 = result.queryPayload;
		expect(payload.requestType).toBe('raw');
		const builderQuery = payload.compositeQuery.queries.find(
			(q) => q.type === 'builder_query',
		) as QueryEnvelope;
		// For RAW request type, aggregations should be omitted
		const logSpec = builderQuery.spec as LogBuilderQuery;
		expect(logSpec.aggregations).toBeUndefined();
	});

	it('maps groupBy, order, having, aggregations and filter for logs builder query', () => {
		const getStartEndRangeTime = jest.requireMock('lib/getStartEndRangeTime')
			.default as jest.Mock;
		getStartEndRangeTime.mockReturnValueOnce({
			start: '1754623641',
			end: '1754645241',
		});

		const props: GetQueryResultsProps = {
			query: {
				queryType: EQueryType.QUERY_BUILDER,
				id: 'e643e387-1996-4449-97b6-9ef4498a0573',
				unit: undefined,
				promql: [{ name: 'A', query: '', legend: '', disabled: false }],
				clickhouse_sql: [{ name: 'A', legend: '', disabled: false, query: '' }],
				builder: {
					queryData: [
						{
							dataSource: DataSource.LOGS,
							queryName: 'A',
							aggregateOperator: 'count',
							aggregateAttribute: {
								key: '',
								dataType: DataTypes.EMPTY,
								type: '',
							},
							timeAggregation: 'rate',
							spaceAggregation: 'sum',
							filter: { expression: "service.name = 'adservice'" },
							aggregations: [
								{ expression: 'count() as cnt avg(code.lineno) ' } as LogAggregation,
							],
							functions: [],
							filters: {
								items: [
									{
										id: '14c790ec-54d1-42f0-a889-3b4f0fb79852',
										op: '=',
										key: { id: 'service.name', key: 'service.name', type: '' },
										value: 'adservice',
									},
								],
								op: 'AND',
							},
							expression: 'A',
							disabled: false,
							stepInterval: 80,
							having: { expression: 'count() > 0' },
							limit: 600,
							orderBy: [{ columnName: 'service.name', order: 'desc' }],
							groupBy: [
								{
									key: 'service.name',
									type: '',
								},
							],
							legend: '{{service.name}}',
							reduceTo: ReduceOperators.AVG,
							offset: 0,
							pageSize: 100,
						},
					],
					queryFormulas: [],
					queryTraceOperator: [],
				},
			},
			graphType: PANEL_TYPES.TIME_SERIES,
			selectedTime: 'GLOBAL_TIME',
			globalSelectedInterval: 'custom' as never,
			variables: {},
		};

		const result = prepareQueryRangePayloadV5(props);

		expect(result).toStrictEqual(
			expect.objectContaining({
				legendMap: { A: '{{service.name}}' },
				queryPayload: expect.objectContaining({
					schemaVersion: 'v1',
					start: 1754623641000,
					end: 1754645241000,
					requestType: 'time_series',
					compositeQuery: expect.objectContaining({
						queries: [
							{
								type: 'builder_query',
								spec: expect.objectContaining({
									name: 'A',
									signal: 'logs',
									stepInterval: 80,
									disabled: false,
									filter: { expression: "service.name = 'adservice'" },
									groupBy: [
										{
											name: 'service.name',
											fieldDataType: '',
											fieldContext: '',
										},
									],
									limit: 600,
									order: [
										{
											key: { name: 'service.name' },
											direction: 'desc',
										},
									],
									legend: '{{service.name}}',
									having: { expression: 'count() > 0' },
									aggregations: [
										{ expression: 'count()', alias: 'cnt' },
										{ expression: 'avg(code.lineno)' },
									],
								}),
							},
						],
					}),
					formatOptions: { formatTableResultForUI: false, fillGaps: false },
					variables: {},
				}),
			}),
		);
	});

	it('sends source audit on a logs query that targets audit', () => {
		const [envelope] = convertBuilderQueriesToV5(
			{
				A: baseBuilderQuery({ dataSource: DataSource.LOGS, source: 'audit' }),
			},
			'raw',
		);

		expect(envelope.spec).toMatchObject({ signal: 'logs', source: 'audit' });
	});

	it('sends no source on a plain logs query', () => {
		const [envelope] = convertBuilderQueriesToV5(
			{
				A: baseBuilderQuery({ dataSource: DataSource.LOGS, source: '' }),
			},
			'raw',
		);

		expect(envelope.spec).not.toHaveProperty('source');
	});

	it('builds payload for builder queries with filters array but no filter expression', () => {
		const props: GetQueryResultsProps = {
			query: {
				queryType: EQueryType.QUERY_BUILDER,
				id: 'q8',
				unit: undefined,
				promql: [],
				clickhouse_sql: [],
				builder: {
					queryData: [
						baseBuilderQuery({
							dataSource: DataSource.LOGS,
							filter: { expression: '' },
							filters: {
								items: [
									{
										id: '1',
										key: { key: 'service.name', type: 'string' },
										op: '=',
										value: 'payment-service',
									},
									{
										id: '2',
										key: { key: 'http.status_code', type: 'number' },
										op: '>=',
										value: 400,
									},
									{
										id: '3',
										key: { key: 'message', type: 'string' },
										op: 'contains',
										value: 'error',
									},
								],
								op: 'AND',
							},
						}),
					],
					queryFormulas: [],
					queryTraceOperator: [],
				},
			},
			graphType: PANEL_TYPES.LIST,
			selectedTime: 'GLOBAL_TIME',
			start,
			end,
		};

		const result = prepareQueryRangePayloadV5(props);

		expect(result.legendMap).toStrictEqual({ A: 'Legend A' });
		expect(result.queryPayload.compositeQuery.queries).toHaveLength(1);

		const builderQuery = result.queryPayload.compositeQuery.queries.find(
			(q) => q.type === 'builder_query',
		) as QueryEnvelope;
		const logSpec = builderQuery.spec as LogBuilderQuery;

		expect(logSpec.name).toBe('A');
		expect(logSpec.signal).toBe('logs');
		expect(logSpec.filter).toStrictEqual({
			expression:
				"service.name = 'payment-service' AND http.status_code >= 400 AND message contains 'error'",
		});
	});

	it('uses filter.expression when only expression is provided', () => {
		const props: GetQueryResultsProps = {
			query: {
				queryType: EQueryType.QUERY_BUILDER,
				id: 'q9',
				unit: undefined,
				promql: [],
				clickhouse_sql: [],
				builder: {
					queryData: [
						baseBuilderQuery({
							dataSource: DataSource.LOGS,
							filter: { expression: 'http.status_code >= 500' },
							filters: undefined as unknown as IBuilderQuery['filters'],
						}),
					],
					queryFormulas: [],
					queryTraceOperator: [],
				},
			},
			graphType: PANEL_TYPES.LIST,
			selectedTime: 'GLOBAL_TIME',
			start,
			end,
		};

		const result = prepareQueryRangePayloadV5(props);
		const builderQuery = result.queryPayload.compositeQuery.queries.find(
			(q) => q.type === 'builder_query',
		) as QueryEnvelope;
		const logSpec = builderQuery.spec as LogBuilderQuery;
		expect(logSpec.filter).toStrictEqual({
			expression: 'http.status_code >= 500',
		});
	});

	it('derives expression from filters when filter is undefined', () => {
		const props: GetQueryResultsProps = {
			query: {
				queryType: EQueryType.QUERY_BUILDER,
				id: 'q10',
				unit: undefined,
				promql: [],
				clickhouse_sql: [],
				builder: {
					queryData: [
						baseBuilderQuery({
							dataSource: DataSource.LOGS,
							filter: undefined as unknown as IBuilderQuery['filter'],
							filters: {
								items: [
									{
										id: '1',
										key: { key: 'service.name', type: 'string' },
										op: '=',
										value: 'checkout',
									},
								],
								op: 'AND',
							},
						}),
					],
					queryFormulas: [],
					queryTraceOperator: [],
				},
			},
			graphType: PANEL_TYPES.LIST,
			selectedTime: 'GLOBAL_TIME',
			start,
			end,
		};

		const result = prepareQueryRangePayloadV5(props);
		const builderQuery = result.queryPayload.compositeQuery.queries.find(
			(q) => q.type === 'builder_query',
		) as QueryEnvelope;
		const logSpec = builderQuery.spec as LogBuilderQuery;
		expect(logSpec.filter).toStrictEqual({
			expression: "service.name = 'checkout'",
		});
	});

	it('prefers filter.expression over filters when both are present', () => {
		const props: GetQueryResultsProps = {
			query: {
				queryType: EQueryType.QUERY_BUILDER,
				id: 'q11',
				unit: undefined,
				promql: [],
				clickhouse_sql: [],
				builder: {
					queryData: [
						baseBuilderQuery({
							dataSource: DataSource.LOGS,
							filter: { expression: "service.name = 'frontend'" },
							filters: {
								items: [
									{
										id: '1',
										key: { key: 'service.name', type: 'string' },
										op: '=',
										value: 'backend',
									},
								],
								op: 'AND',
							},
						}),
					],
					queryFormulas: [],
					queryTraceOperator: [],
				},
			},
			graphType: PANEL_TYPES.LIST,
			selectedTime: 'GLOBAL_TIME',
			start,
			end,
		};

		const result = prepareQueryRangePayloadV5(props);
		const builderQuery = result.queryPayload.compositeQuery.queries.find(
			(q) => q.type === 'builder_query',
		) as QueryEnvelope;
		const logSpec = builderQuery.spec as LogBuilderQuery;
		expect(logSpec.filter).toStrictEqual({
			expression: "service.name = 'frontend'",
		});
	});

	it('returns empty expression when neither filter nor filters provided', () => {
		const props: GetQueryResultsProps = {
			query: {
				queryType: EQueryType.QUERY_BUILDER,
				id: 'q12',
				unit: undefined,
				promql: [],
				clickhouse_sql: [],
				builder: {
					queryData: [
						baseBuilderQuery({
							dataSource: DataSource.LOGS,
							filter: undefined as unknown as IBuilderQuery['filter'],
							filters: undefined as unknown as IBuilderQuery['filters'],
						}),
					],
					queryFormulas: [],
					queryTraceOperator: [],
				},
			},
			graphType: PANEL_TYPES.LIST,
			selectedTime: 'GLOBAL_TIME',
			start,
			end,
		};

		const result = prepareQueryRangePayloadV5(props);
		const builderQuery = result.queryPayload.compositeQuery.queries.find(
			(q) => q.type === 'builder_query',
		) as QueryEnvelope;
		const logSpec = builderQuery.spec as LogBuilderQuery;
		expect(logSpec.filter).toStrictEqual({ expression: '' });
	});

	it('returns empty expression when filters provided with empty items', () => {
		const props: GetQueryResultsProps = {
			query: {
				queryType: EQueryType.QUERY_BUILDER,
				id: 'q13',
				unit: undefined,
				promql: [],
				clickhouse_sql: [],
				builder: {
					queryData: [
						baseBuilderQuery({
							dataSource: DataSource.LOGS,
							filter: { expression: '' },
							filters: { items: [], op: 'AND' },
						}),
					],
					queryFormulas: [],
					queryTraceOperator: [],
				},
			},
			graphType: PANEL_TYPES.LIST,
			selectedTime: 'GLOBAL_TIME',
			start,
			end,
		};

		const result = prepareQueryRangePayloadV5(props);
		const builderQuery = result.queryPayload.compositeQuery.queries.find(
			(q) => q.type === 'builder_query',
		) as QueryEnvelope;
		const logSpec = builderQuery.spec as LogBuilderQuery;
		expect(logSpec.filter).toStrictEqual({ expression: '' });
	});

	it('sends the AI slot as builder_ai_query envelopes, ignoring builder', () => {
		const props: GetQueryResultsProps = {
			query: {
				queryType: EQueryType.AI_QUERY_BUILDER,
				id: 'q-ai',
				unit: undefined,
				promql: [],
				clickhouse_sql: [],
				builder: {
					queryData: [baseBuilderQuery({ queryName: 'M' })],
					queryFormulas: [],
					queryTraceOperator: [],
				},
				builder_ai_query: {
					queryData: [
						baseBuilderQuery({ queryName: 'A', dataSource: DataSource.TRACES }),
					],
					queryFormulas: [],
					queryTraceOperator: [],
				},
			},
			graphType: PANEL_TYPES.TIME_SERIES,
			selectedTime: 'GLOBAL_TIME',
			start,
			end,
		};

		const { queries } =
			prepareQueryRangePayloadV5(props).queryPayload.compositeQuery;
		expect(
			queries.map((q) => [q.type, (q.spec as { name: string }).name]),
		).toStrictEqual([['builder_ai_query', 'A']]);
	});
});

describe('mapPanelTypeToRequestType', () => {
	it('sends a scatter plot as scalar, like a table', () => {
		expect(mapPanelTypeToRequestType(PANEL_TYPES.SCATTER)).toBe('scalar');
	});

	it('sends a heatmap as a heatmap request', () => {
		expect(mapPanelTypeToRequestType(PANEL_TYPES.HEATMAP)).toBe('heatmap');
	});
});

describe('convertBuilderQueriesToV5 having normalization', () => {
	const buildSpec = (having: unknown): MetricBuilderQuery => {
		const [envelope] = convertBuilderQueriesToV5(
			{
				A: {
					dataSource: DataSource.METRICS,
					queryName: 'A',
					aggregations: [{ metricName: 'm', spaceAggregation: 'p99' }],
					having,
				} as unknown as IBuilderQuery,
			},
			'time_series',
			PANEL_TYPES.TIME_SERIES,
		);
		return envelope.spec as MetricBuilderQuery;
	};

	it.each([
		['a legacy V4 array', []],
		['a blank empty-object having', { expression: '' }],
		['a whitespace-only having', { expression: '   ' }],
		['a nullish having', undefined],
	])('drops %s (serializes to undefined)', (_label, having) => {
		expect(buildSpec(having).having).toBeUndefined();
	});

	it('preserves a real having expression', () => {
		expect(buildSpec({ expression: 'count() > 5' }).having).toStrictEqual({
			expression: 'count() > 5',
		});
	});
});

describe('convertBuilderQueriesToV5 builder query type', () => {
	const buildEnvelope = (
		builderQueryType: IBuilderQuery['builderQueryType'],
		requestType: RequestType,
	): QueryEnvelope => {
		const [envelope] = convertBuilderQueriesToV5(
			{
				A: {
					dataSource: DataSource.TRACES,
					queryName: 'A',
					builderQueryType,
				} as unknown as IBuilderQuery,
			},
			requestType,
		);
		return envelope;
	};

	it.each<[RequestType]>([
		['trace'],
		['raw'],
		['time_series'],
		['scalar'],
		['distribution'],
	])('sends builder_ai_query for the %s request type', (requestType) => {
		expect(buildEnvelope('builder_ai_query', requestType).type).toBe(
			'builder_ai_query',
		);
	});

	it.each<[string, IBuilderQuery['builderQueryType']]>([
		['an unmarked query', undefined],
		['an explicitly generic query', 'builder_query'],
	])('sends builder_query for %s', (_label, builderQueryType) => {
		expect(buildEnvelope(builderQueryType, 'trace').type).toBe('builder_query');
	});
});

describe('convertBuilderQueriesToV5 aggregateOver', () => {
	const buildSpec = (
		builderQueryType: IBuilderQuery['builderQueryType'],
		panelType: PANEL_TYPES,
	): QueryEnvelope['spec'] => {
		const query: IBuilderQuery = {
			...initialQueryBuilderFormValuesMap.traces,
			builderQueryType,
			aggregateOver: Querybuildertypesv5AggregateOverDTO.traces,
		};
		const [envelope] = convertBuilderQueriesToV5(
			{ A: query },
			mapPanelTypeToRequestType(panelType),
			panelType,
		);
		return envelope.spec;
	};

	it.each([
		PANEL_TYPES.TIME_SERIES,
		PANEL_TYPES.BAR,
		PANEL_TYPES.AREA,
		PANEL_TYPES.HISTOGRAM,
		PANEL_TYPES.TABLE,
		PANEL_TYPES.PIE,
		PANEL_TYPES.VALUE,
	])('keeps aggregateOver on an AI query for a %s panel', (panelType) => {
		expect(buildSpec('builder_ai_query', panelType)).toHaveProperty(
			'aggregateOver',
			Querybuildertypesv5AggregateOverDTO.traces,
		);
	});

	it.each([
		PANEL_TYPES.LIST,
		PANEL_TYPES.TRACE,
		PANEL_TYPES.HEATMAP,
		PANEL_TYPES.DISTRIBUTION,
	])('drops aggregateOver on an AI query for a %s panel', (panelType) => {
		expect(buildSpec('builder_ai_query', panelType)).not.toHaveProperty(
			'aggregateOver',
		);
	});

	it('drops aggregateOver on a regular traces query', () => {
		expect(
			buildSpec('builder_query', PANEL_TYPES.TIME_SERIES),
		).not.toHaveProperty('aggregateOver');
	});
});

describe('createAggregation fallback', () => {
	const logsQuery = (expression: string): Partial<IBuilderQuery> => ({
		dataSource: DataSource.LOGS,
		aggregations: [{ expression }],
	});

	it('sends no aggregation for a heatmap with no field', () => {
		expect(createAggregation(logsQuery(''), PANEL_TYPES.HEATMAP)).toStrictEqual(
			[],
		);
	});

	it('reads a field on a heatmap and turns it into count() elsewhere', () => {
		expect(
			createAggregation(logsQuery('duration_nano'), PANEL_TYPES.HEATMAP),
		).toStrictEqual([{ expression: 'duration_nano' }]);
		expect(
			createAggregation(logsQuery('duration_nano'), PANEL_TYPES.TIME_SERIES),
		).toStrictEqual([{ expression: 'count()' }]);
	});

	it('still defaults other panels to count()', () => {
		expect(
			createAggregation(logsQuery(''), PANEL_TYPES.TIME_SERIES),
		).toStrictEqual([{ expression: 'count()' }]);
	});

	it('sends the field of a logs heatmap query', () => {
		const [envelope] = convertBuilderQueriesToV5(
			{
				A: {
					...logsQuery('duration_nano'),
					queryName: 'A',
				} as IBuilderQuery,
			},
			mapPanelTypeToRequestType(PANEL_TYPES.HEATMAP),
			PANEL_TYPES.HEATMAP,
		);
		expect((envelope.spec as LogBuilderQuery).aggregations).toStrictEqual([
			{ expression: 'duration_nano' },
		]);
	});
});
