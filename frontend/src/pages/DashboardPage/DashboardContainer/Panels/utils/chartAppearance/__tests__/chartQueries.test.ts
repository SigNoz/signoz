import {
	DashboardtypesLineStyleDTO,
	type DashboardtypesPanelSpecDTO,
	type DashboardtypesQueryDTO,
} from 'api/generated/services/sigNoz.schemas';

import {
	listChartQueries,
	pruneQueryAppearance,
	setQueryOverride,
} from '../chartQueries';

const compositeOf = (...queries: unknown[]): DashboardtypesQueryDTO[] =>
	[
		{ spec: { plugin: { kind: 'signoz/CompositeQuery', spec: { queries } } } },
	] as unknown as DashboardtypesQueryDTO[];

const builder = (spec: Record<string, unknown>): unknown => ({
	type: 'builder_query',
	spec,
});

const DASHED = { lineStyle: DashboardtypesLineStyleDTO.dashed };
const SOLID = { lineStyle: DashboardtypesLineStyleDTO.solid };

describe('listChartQueries', () => {
	it('keys and names each kind of query', () => {
		const queries = compositeOf(
			builder({
				name: 'A',
				legend: '{{service.name}}',
				aggregations: [{ metricName: 'latency', spaceAggregation: 'p99' }],
			}),
			builder({
				name: 'B',
				aggregations: [
					{ expression: 'count()' },
					{ expression: 'p99(duration_nano)', alias: 'slowest' },
				],
			}),
			builder({ name: 'C', legend: 'Requests', aggregations: [{}] }),
			builder({ name: 'D', disabled: true }),
			{ type: 'builder_formula', spec: { name: 'F1', expression: 'A / C' } },
			{
				type: 'builder_trace_operator',
				spec: {
					name: 'T1',
					expression: 'A => B',
					aggregations: [{ expression: 'count()' }, { expression: 'avg(x)' }],
				},
			},
			{ type: 'promql', spec: { name: 'P', query: 'up' } },
			{ type: 'clickhouse_sql', spec: { name: 'Q', query: 'SELECT 1' } },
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

	it('removes an emptied override without a trace', () => {
		expect(
			setQueryOverride({ ...SOLID, queries: { 'A.count()': DASHED } }, query, {}),
		).toStrictEqual(SOLID);
	});

	it("keeps an emptied override that hides the whole query's one", () => {
		expect(setQueryOverride({ queries: { A: DASHED } }, query, {})).toStrictEqual(
			{ queries: { A: DASHED, 'A.count()': {} } },
		);
	});
});

describe('pruneQueryAppearance', () => {
	const specWith = (
		overrides: Record<string, unknown>,
	): DashboardtypesPanelSpecDTO =>
		({
			plugin: { spec: { chartAppearance: { ...SOLID, queries: overrides } } },
			queries: compositeOf(
				builder({
					name: 'A',
					aggregations: [{ expression: 'count()' }, { expression: 'sum(x)' }],
				}),
				builder({ name: 'B', disabled: true }),
			),
		}) as unknown as DashboardtypesPanelSpecDTO;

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
