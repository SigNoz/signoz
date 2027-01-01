import {
	DashboardtypesLineStyleDTO,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesKind,
	type DashboardtypesPanelSpecDTO,
	type DashboardtypesQueryDTO,
	DashboardtypesQueryPluginVariantGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5CompositeQueryDTOKind as CompositeQueryKind,
	type DashboardtypesTimeSeriesQueryAppearanceDTO,
	MetrictypesSpaceAggregationDTO,
	type Querybuildertypesv5BuilderQuerySpecDTO,
	Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5MetricAggregationDTOSignal as MetricSignal,
	Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5TraceAggregationDTOSignal as TraceSignal,
	Querybuildertypesv5QueryEnvelopeBuilderDTOType as BuilderType,
	Querybuildertypesv5QueryEnvelopeClickHouseSQLDTOType as ClickHouseType,
	type Querybuildertypesv5QueryEnvelopeDTO,
	Querybuildertypesv5QueryEnvelopeFormulaDTOType as FormulaType,
	Querybuildertypesv5QueryEnvelopePromQLDTOType as PromQLType,
	Querybuildertypesv5QueryEnvelopeTraceOperatorDTOType as TraceOperatorType,
	Querybuildertypesv5RequestTypeDTO,
} from 'api/generated/services/sigNoz.schemas';

import {
	listChartQueries,
	pruneQueryAppearance,
	setQueryOverride,
} from '../chartQueries';

const compositeOf = (
	...queries: Querybuildertypesv5QueryEnvelopeDTO[]
): DashboardtypesQueryDTO[] => [
	{
		kind: Querybuildertypesv5RequestTypeDTO.time_series,
		spec: {
			plugin: {
				kind: CompositeQueryKind['signoz/CompositeQuery'],
				spec: { queries },
			},
		},
	},
];

const builder = (
	spec: Querybuildertypesv5BuilderQuerySpecDTO,
): Querybuildertypesv5QueryEnvelopeDTO => ({
	type: BuilderType.builder_query,
	spec,
});

const DASHED = { lineStyle: DashboardtypesLineStyleDTO.dashed };
const SOLID = { lineStyle: DashboardtypesLineStyleDTO.solid };

describe('listChartQueries', () => {
	it('keys and names each kind of query', () => {
		const queries = compositeOf(
			builder({
				name: 'A',
				signal: MetricSignal.metrics,
				legend: '{{service.name}}',
				aggregations: [
					{
						metricName: 'latency',
						spaceAggregation: MetrictypesSpaceAggregationDTO.p99,
					},
				],
			}),
			builder({
				name: 'B',
				signal: TraceSignal.traces,
				aggregations: [
					{ expression: 'count()' },
					{ expression: 'p99(duration_nano)', alias: 'slowest' },
				],
			}),
			builder({
				name: 'C',
				signal: TraceSignal.traces,
				legend: 'Requests',
				aggregations: [{}],
			}),
			builder({ name: 'D', signal: TraceSignal.traces, disabled: true }),
			{
				type: FormulaType.builder_formula,
				spec: { name: 'F1', expression: 'A / C' },
			},
			{
				type: TraceOperatorType.builder_trace_operator,
				spec: {
					name: 'T1',
					expression: 'A => B',
					aggregations: [{ expression: 'count()' }, { expression: 'avg(x)' }],
				},
			},
			{ type: PromQLType.promql, spec: { name: 'P', query: 'up' } },
			{
				type: ClickHouseType.clickhouse_sql,
				spec: { name: 'Q', query: 'SELECT 1' },
			},
		);

		expect(
			listChartQueries(queries).map(({ columnKey, name }) => [columnKey, name]),
		).toStrictEqual([
			['A', 'p99(latency)'],
			['B.count()', 'count()'],
			['B.p99(duration_nano)', 'slowest'],
			['C', 'Requests'],
			['F1', 'A / C'],
			['T1', 'A => B'],
			['P', 'up'],
			['Q', 'Query Q'],
		]);
	});
});

describe('setQueryOverride', () => {
	const query = { columnKey: 'A.count()', queryName: 'A' };

	it('clears the last override to null, as the API returns it', () => {
		expect(
			setQueryOverride({ ...SOLID, queries: { 'A.count()': DASHED } }, query, {}),
		).toStrictEqual({ ...SOLID, queries: null });
	});

	it("keeps an emptied override that hides the whole query's one", () => {
		expect(setQueryOverride({ queries: { A: DASHED } }, query, {})).toStrictEqual(
			{ queries: { A: DASHED, 'A.count()': {} } },
		);
	});
});

describe('pruneQueryAppearance', () => {
	const specWith = (
		overrides: Record<string, DashboardtypesTimeSeriesQueryAppearanceDTO>,
	): DashboardtypesPanelSpecDTO => ({
		display: { name: '' },
		plugin: {
			kind: TimeSeriesKind['signoz/TimeSeriesPanel'],
			spec: { chartAppearance: { ...SOLID, queries: overrides } },
		},
		queries: compositeOf(
			builder({
				name: 'A',
				signal: TraceSignal.traces,
				aggregations: [{ expression: 'count()' }, { expression: 'sum(x)' }],
			}),
			builder({ name: 'B', signal: TraceSignal.traces, disabled: true }),
		),
	});

	it('drops only the overrides of queries the panel lost', () => {
		expect(
			pruneQueryAppearance(
				specWith({
					A: DASHED,
					'A.sum(x)': DASHED,
					'A.avg(x)': DASHED,
					B: DASHED,
					C: DASHED,
				}),
			).plugin.spec,
		).toStrictEqual({
			chartAppearance: {
				...SOLID,
				queries: { A: DASHED, 'A.sum(x)': DASHED, B: DASHED },
			},
		});
	});

	it('returns the same spec when nothing is lost', () => {
		const spec = specWith({ A: DASHED });

		expect(pruneQueryAppearance(spec)).toBe(spec);
	});
});
