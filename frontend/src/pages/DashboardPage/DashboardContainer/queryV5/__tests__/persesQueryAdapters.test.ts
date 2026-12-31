import type {
	DashboardtypesQueryDTO,
	Querybuildertypesv5CompositeQueryDTO,
	Querybuildertypesv5QueryEnvelopeDTO,
} from 'api/generated/services/sigNoz.schemas';
import {
	Querybuildertypesv5AggregateOverDTO,
	Querybuildertypesv5BucketOptionsLogDTOKind,
	TelemetrytypesSourceDTO,
} from 'api/generated/services/sigNoz.schemas';
import {
	initialQueriesMap,
	initialQueryAIWithType,
	initialQueryBuilderFormValuesMap,
	PANEL_TYPES,
} from 'constants/queryBuilder';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';
import { EQueryType } from 'types/common/dashboard';
import { DataSource, ReduceOperators } from 'types/common/queryBuilder';

import {
	envelopesToQuery,
	fromPerses,
	panelTypeToRequestType,
	toPerses,
} from '../persesQueryAdapters';

/** A bare perses query (single plugin, not wrapped in a CompositeQuery). */
function bareQuery(
	pluginKind: string,
	spec: Record<string, unknown>,
): DashboardtypesQueryDTO {
	return {
		kind: 'scalar',
		spec: { plugin: { kind: pluginKind, spec } },
	} as unknown as DashboardtypesQueryDTO;
}

describe('persesQueryAdapters', () => {
	describe('panelTypeToRequestType', () => {
		it.each([
			[PANEL_TYPES.TIME_SERIES, 'time_series'],
			// HISTOGRAM and BAR bin client-side from time-series data; sending
			// 'distribution' would return a shape the renderers can't bin.
			[PANEL_TYPES.BAR, 'time_series'],
			[PANEL_TYPES.HISTOGRAM, 'time_series'],
			[PANEL_TYPES.TABLE, 'scalar'],
			[PANEL_TYPES.PIE, 'scalar'],
			[PANEL_TYPES.VALUE, 'scalar'],
			[PANEL_TYPES.LIST, 'raw'],
			[PANEL_TYPES.TRACE, 'trace'],
		])('%s → %s', (panelType, requestType) => {
			expect(panelTypeToRequestType(panelType)).toBe(requestType);
		});
	});

	describe('fromPerses', () => {
		it('returns a fresh metrics builder query for an empty panel', () => {
			const query = fromPerses([], PANEL_TYPES.TIME_SERIES);
			expect(query.queryType).toBe(EQueryType.QUERY_BUILDER);
			expect(query.builder.queryData.length).toBeGreaterThan(0);
		});

		it('returns the metrics default when queries is empty', () => {
			expect(fromPerses([], PANEL_TYPES.TIME_SERIES)).toStrictEqual(
				initialQueriesMap[DataSource.METRICS],
			);
		});

		it('derives the PromQL query type from a promql plugin', () => {
			const queries = [
				bareQuery('signoz/PromQLQuery', {
					name: 'A',
					query: 'up',
					disabled: false,
				}),
			];
			expect(fromPerses(queries, PANEL_TYPES.TIME_SERIES).queryType).toBe(
				EQueryType.PROM,
			);
		});

		it('derives the ClickHouse query type from a clickhouse plugin', () => {
			const queries = [
				bareQuery('signoz/ClickHouseSQL', {
					name: 'A',
					query: 'SELECT 1',
					disabled: false,
				}),
			];
			expect(fromPerses(queries, PANEL_TYPES.TIME_SERIES).queryType).toBe(
				EQueryType.CLICKHOUSE,
			);
		});

		it('opens an AI panel on the AI query type with its queries in the AI slot', () => {
			const restored = fromPerses(
				toPerses(initialQueryAIWithType, PANEL_TYPES.LIST),
				PANEL_TYPES.LIST,
			);

			expect(restored.queryType).toBe(EQueryType.AI_QUERY_BUILDER);
			expect(restored.builder.queryData).toStrictEqual([]);
			expect(restored.builder_ai_query?.queryData[0].dataSource).toBe(
				DataSource.TRACES,
			);
		});

		// The API lets an AI query omit its signal; without one the mapper falls back to
		// metrics, and the next save drops everything a traces query carries.
		it('opens an AI query saved without a signal on traces', () => {
			const restored = fromPerses(
				[
					bareQuery('signoz/AIBuilderQuery', {
						name: 'A',
						aggregateOver: Querybuildertypesv5AggregateOverDTO.traces,
						aggregations: [{ expression: 'count()' }],
					}),
				],
				PANEL_TYPES.TIME_SERIES,
			);

			expect(restored.builder_ai_query?.queryData[0]).toMatchObject({
				dataSource: DataSource.TRACES,
				aggregateOver: Querybuildertypesv5AggregateOverDTO.traces,
			});
		});
	});

	describe('envelopesToQuery', () => {
		it('returns the metrics default for an empty envelope list', () => {
			expect(envelopesToQuery([], PANEL_TYPES.TIME_SERIES)).toStrictEqual(
				initialQueriesMap[DataSource.METRICS],
			);
		});

		it('maps a promql envelope to a PromQL query', () => {
			const envelopes: Querybuildertypesv5QueryEnvelopeDTO[] = [
				{
					type: 'promql',
					spec: { name: 'A', query: 'up', disabled: false },
				} as unknown as Querybuildertypesv5QueryEnvelopeDTO,
			];
			expect(envelopesToQuery(envelopes, PANEL_TYPES.TIME_SERIES).queryType).toBe(
				EQueryType.PROM,
			);
		});
	});

	describe('bucket options', () => {
		const bucketOptions = {
			kind: Querybuildertypesv5BucketOptionsLogDTOKind.log,
			spec: { scale: 0 },
		};

		const heatmapQuery = (): Query => ({
			...initialQueriesMap[DataSource.METRICS],
			builder: {
				...initialQueriesMap[DataSource.METRICS].builder,
				queryData: [
					{
						...initialQueriesMap[DataSource.METRICS].builder.queryData[0],
						bucketOptions,
					},
				],
			},
		});

		it('writes the axis onto the builder query spec', () => {
			const result = toPerses(heatmapQuery(), PANEL_TYPES.HEATMAP);

			expect(result[0].kind).toBe('heatmap');
			const [envelope] = (
				result[0].spec.plugin.spec as Querybuildertypesv5CompositeQueryDTO
			).queries as [Querybuildertypesv5QueryEnvelopeDTO];
			expect(
				(envelope.spec as { bucketOptions?: unknown }).bucketOptions,
			).toStrictEqual(bucketOptions);
		});

		it('reads the axis back off the builder query spec', () => {
			const restored = fromPerses(
				toPerses(heatmapQuery(), PANEL_TYPES.HEATMAP),
				PANEL_TYPES.HEATMAP,
			);

			expect(restored.builder.queryData[0].bucketOptions).toStrictEqual(
				bucketOptions,
			);
		});

		// Explicit-undefined, like every other unset field `createBaseSpec` emits; it
		// drops out of the payload at JSON.stringify.
		it("writes and reads a formula's own axis", () => {
			const base = initialQueriesMap[DataSource.METRICS];
			const withFormula: Query = {
				...base,
				builder: {
					...base.builder,
					queryData: [{ ...base.builder.queryData[0], disabled: true }],
					queryFormulas: [
						{
							queryName: 'F1',
							expression: 'A',
							legend: '',
							disabled: false,
							bucketOptions,
						},
					],
				},
			};

			const perses = toPerses(withFormula, PANEL_TYPES.HEATMAP);
			const envelopes = (
				perses[0].spec.plugin.spec as Querybuildertypesv5CompositeQueryDTO
			).queries as Querybuildertypesv5QueryEnvelopeDTO[];
			const formulaEnvelope = envelopes.find(
				(envelope) => envelope.type === 'builder_formula',
			);

			expect(
				(formulaEnvelope?.spec as { bucketOptions?: unknown })?.bucketOptions,
			).toStrictEqual(bucketOptions);

			const restored = fromPerses(perses, PANEL_TYPES.HEATMAP);
			expect(restored.builder.queryFormulas[0].bucketOptions).toStrictEqual(
				bucketOptions,
			);
		});

		it('emits no axis when none is set', () => {
			const result = toPerses(
				initialQueriesMap[DataSource.METRICS],
				PANEL_TYPES.HEATMAP,
			);

			const [envelope] = (
				result[0].spec.plugin.spec as Querybuildertypesv5CompositeQueryDTO
			).queries as [Querybuildertypesv5QueryEnvelopeDTO];
			expect(
				(envelope.spec as { bucketOptions?: unknown }).bucketOptions,
			).toBeUndefined();
		});
	});

	describe('toPerses', () => {
		it('wraps the query in a single signoz/CompositeQuery keyed to the panel request type', () => {
			const result = toPerses(
				initialQueriesMap[DataSource.METRICS],
				PANEL_TYPES.TIME_SERIES,
			);

			expect(result).toHaveLength(1);
			expect(result[0].kind).toBe('time_series');
			expect(result[0].spec.plugin.kind).toBe('signoz/CompositeQuery');
		});

		it('maps a VALUE panel to the scalar request type', () => {
			const result = toPerses(
				initialQueriesMap[DataSource.METRICS],
				PANEL_TYPES.VALUE,
			);
			expect(result[0].kind).toBe('scalar');
		});

		it('emits a bare signoz/AIBuilderQuery for an AI List panel', () => {
			const result = toPerses(initialQueryAIWithType, PANEL_TYPES.LIST);

			expect(result).toHaveLength(1);
			expect(result[0].spec.plugin.kind).toBe('signoz/AIBuilderQuery');
		});

		it('emits signoz/AIBuilderQuery for an AI-typed List query, from its own slot', () => {
			const query: Query = {
				...initialQueriesMap[DataSource.METRICS],
				queryType: EQueryType.AI_QUERY_BUILDER,
				builder_ai_query: initialQueryAIWithType.builder,
			};

			const result = toPerses(query, PANEL_TYPES.LIST);

			expect(result).toHaveLength(1);
			expect(result[0].spec.plugin.kind).toBe('signoz/AIBuilderQuery');
		});

		it('emits only the active slot, never a parked AI query', () => {
			const query: Query = {
				...initialQueriesMap[DataSource.METRICS],
				builder_ai_query: initialQueryAIWithType.builder,
			};

			const result = toPerses(query, PANEL_TYPES.TIME_SERIES);
			const envelopes = (
				result[0].spec.plugin.spec as { queries?: { type?: string }[] }
			).queries;

			expect(envelopes?.map((e) => e.type)).toStrictEqual(['builder_query']);
		});

		it('preserves an AI List query through toPerses → fromPerses', () => {
			const restored = fromPerses(
				toPerses(initialQueryAIWithType, PANEL_TYPES.LIST),
				PANEL_TYPES.LIST,
			);

			expect(restored.queryType).toBe(EQueryType.AI_QUERY_BUILDER);
			expect(
				restored.builder_ai_query?.queryData[0].builderQueryType,
			).toBeUndefined();
		});

		it('preserves an AI time-series query through fromPerses → toPerses', () => {
			const perses = toPerses(initialQueryAIWithType, PANEL_TYPES.TIME_SERIES);
			const restored = fromPerses(perses, PANEL_TYPES.TIME_SERIES);
			const savedAgain = toPerses(restored, PANEL_TYPES.TIME_SERIES);
			const envelopes = (
				savedAgain[0].spec.plugin.spec as { queries?: { type?: string }[] }
			).queries;

			expect(restored.queryType).toBe(EQueryType.AI_QUERY_BUILDER);
			expect(
				restored.builder_ai_query?.queryData[0].builderQueryType,
			).toBeUndefined();
			expect(envelopes?.[0]?.type).toBe('builder_ai_query');
		});

		describe('aggregateOver', () => {
			const overTraces: Query = {
				...initialQueryAIWithType,
				builder_ai_query: {
					...initialQueryAIWithType.builder,
					queryData: [
						{
							...initialQueryBuilderFormValuesMap.traces,
							aggregateOver: Querybuildertypesv5AggregateOverDTO.traces,
						},
					],
				},
			};

			// Opening a saved panel and saving it again is the path that lost the field.
			const resave = (panelType: PANEL_TYPES): DashboardtypesQueryDTO =>
				toPerses(
					fromPerses(toPerses(overTraces, panelType), panelType),
					panelType,
				)[0];

			it.each([
				PANEL_TYPES.TIME_SERIES,
				PANEL_TYPES.AREA,
				PANEL_TYPES.BAR,
				PANEL_TYPES.HISTOGRAM,
				PANEL_TYPES.TABLE,
				PANEL_TYPES.PIE,
				PANEL_TYPES.VALUE,
			])('survives re-saving an AI %s panel', (panelType) => {
				expect(resave(panelType)).toHaveProperty(
					'spec.plugin.spec.queries.0.spec.aggregateOver',
					Querybuildertypesv5AggregateOverDTO.traces,
				);
			});

			it('is left out of an AI List panel, whose raw request rejects it', () => {
				const saved = resave(PANEL_TYPES.LIST);

				expect(saved).toHaveProperty('spec.plugin.kind', 'signoz/AIBuilderQuery');
				expect(saved).not.toHaveProperty('spec.plugin.spec.aggregateOver');
			});
		});

		it.each([PANEL_TYPES.TABLE, PANEL_TYPES.SCATTER])(
			'sends a %s panel metric query as scalar with its reduceTo, which the API requires',
			(panelType) => {
				const metrics = initialQueriesMap[DataSource.METRICS];
				const query: Query = {
					...metrics,
					builder: {
						...metrics.builder,
						queryData: metrics.builder.queryData.map((queryData) => ({
							...queryData,
							// `aggregations` is a union of arrays, which `map` widens.
							aggregations: queryData.aggregations?.map((aggregation) => ({
								...aggregation,
								reduceTo: ReduceOperators.SUM,
							})) as typeof queryData.aggregations,
						})),
					},
				};

				const [envelope] = toPerses(query, panelType);
				const composite = envelope.spec.plugin.spec as {
					queries: { spec: { aggregations?: { reduceTo?: string }[] } }[];
				};

				expect(envelope.kind).toBe('scalar');
				expect(composite.queries[0].spec.aggregations?.[0]?.reduceTo).toBe('sum');
			},
		);

		it('emits a bare signoz/BuilderQuery for a List panel (not a CompositeQuery)', () => {
			const result = toPerses(
				initialQueriesMap[DataSource.LOGS],
				PANEL_TYPES.LIST,
			);

			expect(result).toHaveLength(1);
			expect(result[0].kind).toBe('raw');
			expect(result[0].spec.plugin.kind).toBe('signoz/BuilderQuery');
		});

		it('drops the pageSize-promoted limit for a List query with no user limit (so it pages server-side)', () => {
			// pageSize with no user limit would otherwise be folded into the V5 limit.
			const withPageSize: Query = {
				...initialQueriesMap[DataSource.LOGS],
				builder: {
					...initialQueriesMap[DataSource.LOGS].builder,
					queryData: [
						{
							...initialQueriesMap[DataSource.LOGS].builder.queryData[0],
							limit: null,
							pageSize: 100,
						},
					],
				},
			};

			const result = toPerses(withPageSize, PANEL_TYPES.LIST);

			const spec = result[0].spec.plugin.spec as { limit?: number };
			expect(spec.limit).toBeUndefined();
		});

		it('drops the pageSize-promoted limit for an AI List query', () => {
			const aiBuilder = initialQueryAIWithType.builder;
			const withPageSize: Query = {
				...initialQueryAIWithType,
				queryType: EQueryType.AI_QUERY_BUILDER,
				builder: { ...aiBuilder, queryData: [] },
				builder_ai_query: {
					...aiBuilder,
					queryData: [{ ...aiBuilder.queryData[0], limit: null, pageSize: 10 }],
				},
			};

			const result = toPerses(withPageSize, PANEL_TYPES.LIST);

			const spec = result[0].spec.plugin.spec as { limit?: number };
			expect(spec.limit).toBeUndefined();
		});

		it('keeps an explicit user limit on a List query (V1 parity: static, unpaged cap)', () => {
			const withLimit: Query = {
				...initialQueriesMap[DataSource.LOGS],
				builder: {
					...initialQueriesMap[DataSource.LOGS].builder,
					queryData: [
						{ ...initialQueriesMap[DataSource.LOGS].builder.queryData[0], limit: 50 },
					],
				},
			};

			const result = toPerses(withLimit, PANEL_TYPES.LIST);

			const spec = result[0].spec.plugin.spec as { limit?: number };
			expect(spec.limit).toBe(50);
		});
	});

	describe('round-trip', () => {
		it('preserves a builder query through toPerses → fromPerses', () => {
			const original: Query = initialQueriesMap[DataSource.METRICS];

			const perses = toPerses(original, PANEL_TYPES.TIME_SERIES);
			const restored = fromPerses(perses, PANEL_TYPES.TIME_SERIES);

			expect(restored.queryType).toBe(EQueryType.QUERY_BUILDER);
			expect(restored.builder.queryData).toHaveLength(
				original.builder.queryData.length,
			);
			expect(restored.builder.queryData[0].dataSource).toBe(
				original.builder.queryData[0].dataSource,
			);
			expect(restored.builder.queryData[0].queryName).toBe(
				original.builder.queryData[0].queryName,
			);
		});

		it('preserves a List builder query through toPerses → fromPerses', () => {
			const original: Query = initialQueriesMap[DataSource.LOGS];

			const perses = toPerses(original, PANEL_TYPES.LIST);
			const restored = fromPerses(perses, PANEL_TYPES.LIST);

			expect(restored.queryType).toBe(EQueryType.QUERY_BUILDER);
			expect(restored.builder.queryData[0].dataSource).toBe(DataSource.LOGS);
		});

		it.each([PANEL_TYPES.LIST, PANEL_TYPES.TIME_SERIES])(
			'preserves the audit source and filter of a %s query',
			(panelType) => {
				const expression = "signoz.audit.outcome = 'failure'";
				const logs = initialQueriesMap[DataSource.LOGS];
				const original: Query = {
					...logs,
					builder: {
						...logs.builder,
						queryData: [
							{
								...logs.builder.queryData[0],
								source: TelemetrytypesSourceDTO.audit,
								filter: { expression },
							},
						],
					},
				};

				const [restored] = fromPerses(toPerses(original, panelType), panelType)
					.builder.queryData;

				expect(restored.source).toBe(TelemetrytypesSourceDTO.audit);
				expect(restored.filter?.expression).toBe(expression);
			},
		);
	});
});
