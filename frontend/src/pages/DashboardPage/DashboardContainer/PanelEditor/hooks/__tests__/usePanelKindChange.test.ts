import type { DashboardtypesPanelSpecDTO } from 'api/generated/services/sigNoz.schemas';
import {
	initialClickHouseData,
	initialFormulaBuilderFormValues,
	initialQueriesMap,
	initialQueryAIWithType,
	initialQueryPromQLData,
	PANEL_TYPES,
} from 'constants/queryBuilder';
import { getActiveBuilder } from 'lib/query/builderSlot';
import { rebuildBuilderForPanelType } from 'lib/query/panelQuery';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import type {
	IBuilderFormula,
	IBuilderQuery,
	Query,
} from 'types/api/queryBuilder/queryBuilderData';
import type { MetricAggregation } from 'types/api/v5/queryRange';
import { EQueryType } from 'types/common/dashboard';
import { DataSource } from 'types/common/queryBuilder';
import { act, renderHook } from 'tests/test-utils';

import { resolveQueryType } from 'pages/DashboardPage/DashboardContainer/Panels/capabilities';
import { getBuilderQueries } from '../../../Panels/utils/getBuilderQueries';
import { toPerses } from '../../../queryV5/persesQueryAdapters';
import { getSwitchedPluginSpec } from '../../getSwitchedPluginSpec';
import { usePanelKindChange } from '../usePanelKindChange';

jest.mock('hooks/queryBuilder/useQueryBuilder', () => ({
	useQueryBuilder: jest.fn(),
}));
jest.mock('lib/query/panelQuery', () => ({
	rebuildBuilderForPanelType: jest.fn(),
}));
jest.mock('../../../Panels/capabilities', () => ({
	resolveQueryType: jest.fn(),
	getSupportedSignals: jest.fn(() => ['metrics']),
	getQueryPanelDefinition: jest.requireActual('../../../Panels/capabilities')
		.getQueryPanelDefinition,
	// Real predicate: these specs use real (query) kinds and the static path is
	// exercised through its own cases below.
	isStaticPanelKind: jest.requireActual('../../../Panels/capabilities')
		.isStaticPanelKind,
}));
jest.mock('../../../queryV5/persesQueryAdapters', () => ({
	toPerses: jest.fn(),
}));
jest.mock('../../getSwitchedPluginSpec', () => ({
	getSwitchedPluginSpec: jest.fn(),
}));
jest.mock('../../../Panels/utils/getBuilderQueries', () => ({
	getBuilderQueries: jest.fn(),
}));

const mockUseQueryBuilder = useQueryBuilder as unknown as jest.Mock;
const mockRebuildBuilder = rebuildBuilderForPanelType as unknown as jest.Mock;
const mockResolveQueryType = resolveQueryType as unknown as jest.Mock;
const mockToPerses = toPerses as unknown as jest.Mock;
const mockGetSwitchedPluginSpec = getSwitchedPluginSpec as unknown as jest.Mock;
const mockGetBuilderQueries = getBuilderQueries as unknown as jest.Mock;

// Opaque sentinels — the leaf utilities are mocked, so only identity matters.
const TABLE_PLUGIN_SPEC = { table: true } as unknown;
const TABLE_QUERIES = [{ id: 'table-q' }] as unknown as NonNullable<
	DashboardtypesPanelSpecDTO['queries']
>;
const LIST_PLUGIN_SPEC = { list: true } as unknown;
const LIST_QUERIES = [{ id: 'list-q' }] as unknown as NonNullable<
	DashboardtypesPanelSpecDTO['queries']
>;
const TRANSFORMED = {
	queryFormulas: [],
	queryData: [{ orderBy: [] }],
} as unknown as Query['builder'];
const CONVERTED = [{ id: 'converted' }] as unknown as NonNullable<
	DashboardtypesPanelSpecDTO['queries']
>;
const SWITCHED_SPEC = { switched: true } as unknown;

const tracesBuilder = (expression: string): Query['builder'] => ({
	...initialQueriesMap.traces.builder,
	queryData: [
		{
			...initialQueriesMap.traces.builder.queryData[0],
			aggregations: [{ expression }],
		},
	],
	queryFormulas: [],
});

const builderWithQueries = (
	queries: (Partial<IBuilderQuery> & { queryName: string; disabled: boolean })[],
	formulas: (Partial<IBuilderFormula> & {
		queryName: string;
		disabled: boolean;
	})[] = [],
): Query['builder'] => ({
	...initialQueriesMap.metrics.builder,
	queryData: queries.map((query) => ({
		...initialQueriesMap.metrics.builder.queryData[0],
		...query,
	})),
	queryFormulas: formulas.map((formula) => ({
		...initialFormulaBuilderFormValues,
		...formula,
	})),
});

function makeSpec(
	kind: string,
	pluginSpec: unknown,
	queries: NonNullable<DashboardtypesPanelSpecDTO['queries']>,
): DashboardtypesPanelSpecDTO {
	return {
		display: { name: 'Panel' },
		plugin: { kind, spec: pluginSpec },
		queries,
	} as unknown as DashboardtypesPanelSpecDTO;
}

const tableSpec = makeSpec(
	'signoz/TablePanel',
	TABLE_PLUGIN_SPEC,
	TABLE_QUERIES,
);
const listSpec = makeSpec('signoz/ListPanel', LIST_PLUGIN_SPEC, LIST_QUERIES);

function fakeQuery(
	id: string,
	queryType: string,
	queryData: Record<string, unknown>[] = [],
): Query {
	return {
		id,
		queryType,
		builder: { queryData },
		promql: [],
		clickhouse_sql: [],
	} as unknown as Query;
}

function builderState(currentQuery: Query): {
	currentQuery: Query;
	redirectWithQueryBuilderData: jest.Mock;
	updateAllQueriesOperators: jest.Mock;
} {
	return {
		currentQuery,
		redirectWithQueryBuilderData: jest.fn(),
		updateAllQueriesOperators: jest.fn((query: Query) => query),
	};
}

type SetSpec = Parameters<typeof usePanelKindChange>[0]['setSpec'];

describe('usePanelKindChange', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockRebuildBuilder.mockReturnValue(TRANSFORMED);
		mockToPerses.mockReturnValue(CONVERTED);
		mockGetSwitchedPluginSpec.mockReturnValue(SWITCHED_SPEC);
		mockGetBuilderQueries.mockReturnValue([{ signal: 'logs' }]);
		// The guard owns coercion (tested in capabilities.test.ts); here it always
		// resolves to Query Builder so the coerced type lands on the rebuilt query.
		mockResolveQueryType.mockReturnValue('builder');
	});

	it('does nothing when switching to the current kind', () => {
		const setSpec = jest.fn();
		const state = builderState(fakeQuery('q', 'builder'));
		mockUseQueryBuilder.mockReturnValue(state);

		const { result } = renderHook(() =>
			usePanelKindChange({
				spec: tableSpec,
				panelType: PANEL_TYPES.TABLE,
				setSpec,
			}),
		);
		act(() => result.current.onChangePanelKind('signoz/TablePanel'));

		expect(setSpec).not.toHaveBeenCalled();
		expect(state.redirectWithQueryBuilderData).not.toHaveBeenCalled();
	});

	it('on first visit: transforms the query and resets the spec to the new kind', () => {
		const setSpec = jest.fn();
		const tableQuery = fakeQuery('table-current', 'builder');
		const state = builderState(tableQuery);
		mockUseQueryBuilder.mockReturnValue(state);

		const { result } = renderHook(() =>
			usePanelKindChange({
				spec: tableSpec,
				panelType: PANEL_TYPES.TABLE,
				setSpec,
			}),
		);
		act(() => result.current.onChangePanelKind('signoz/ListPanel'));

		expect(setSpec).toHaveBeenCalledTimes(1);
		const next = setSpec.mock.calls[0][0] as DashboardtypesPanelSpecDTO;
		expect(next.plugin.kind).toBe('signoz/ListPanel');
		expect(next.plugin.spec).toBe(SWITCHED_SPEC);
		expect(next.queries).toBe(CONVERTED);
		const redirected = state.redirectWithQueryBuilderData.mock
			.calls[0][0] as Query;
		expect(redirected.builder.queryData[0].orderBy).toStrictEqual([
			{ columnName: 'timestamp', order: 'desc' },
		]);
	});

	it('seeds timestamp-desc Order By on every query when switching to a List panel', () => {
		const setSpec = jest.fn();
		mockUseQueryBuilder.mockReturnValue(
			builderState(fakeQuery('ts-current', 'builder')),
		);
		mockRebuildBuilder.mockReturnValue({
			queryData: [{ orderBy: [] }, { orderBy: undefined }],
		} as unknown as Query['builder']);

		const { result } = renderHook(() =>
			usePanelKindChange({
				spec: makeSpec('signoz/TimeSeriesPanel', {}, TABLE_QUERIES),
				panelType: PANEL_TYPES.TIME_SERIES,
				setSpec,
			}),
		);
		act(() => result.current.onChangePanelKind('signoz/ListPanel'));

		const [persisted] = mockToPerses.mock.calls[0] as [Query];
		persisted.builder.queryData.forEach((qd) => {
			expect(qd.orderBy).toStrictEqual([
				{ columnName: 'timestamp', order: 'desc' },
			]);
		});
	});

	it('clears query and formula limits the new kind hides (Table → Geo Map)', () => {
		const setSpec = jest.fn() as jest.MockedFunction<SetSpec>;
		mockUseQueryBuilder.mockReturnValue(
			builderState(fakeQuery('table-current', 'builder')),
		);
		mockRebuildBuilder.mockReturnValue({
			queryData: [{ queryName: 'A', limit: 10 }],
			queryFormulas: [{ queryName: 'F1', limit: 5 }],
		} as unknown as Query['builder']);

		const { result } = renderHook(() =>
			usePanelKindChange({
				spec: makeSpec('signoz/TablePanel', {}, TABLE_QUERIES),
				panelType: PANEL_TYPES.TABLE,
				setSpec,
			}),
		);
		act(() => result.current.onChangePanelKind('signoz/GeoMapPanel'));

		const [persisted] = mockToPerses.mock.calls[0] as [Query];
		expect(persisted.builder.queryData[0].limit).toBeNull();
		expect(persisted.builder.queryFormulas[0].limit).toBeNull();
	});

	it('keeps the limit when the new kind shows it (Geo Map → Table)', () => {
		const setSpec = jest.fn() as jest.MockedFunction<SetSpec>;
		mockUseQueryBuilder.mockReturnValue(
			builderState(fakeQuery('geo-current', 'builder')),
		);
		mockRebuildBuilder.mockReturnValue({
			queryData: [{ queryName: 'A', limit: 10 }],
			queryFormulas: [{ queryName: 'F1', limit: 5 }],
		} as unknown as Query['builder']);

		const { result } = renderHook(() =>
			usePanelKindChange({
				spec: makeSpec('signoz/GeoMapPanel', {}, TABLE_QUERIES),
				panelType: PANEL_TYPES.TABLE,
				setSpec,
			}),
		);
		act(() => result.current.onChangePanelKind('signoz/TablePanel'));

		const [persisted] = mockToPerses.mock.calls[0] as [Query];
		expect(persisted.builder.queryData[0].limit).toBe(10);
		expect(persisted.builder.queryFormulas[0].limit).toBe(5);
	});

	it('clears a trace operator the new kind hides (Table → Geo Map)', () => {
		const setSpec = jest.fn() as jest.MockedFunction<SetSpec>;
		mockUseQueryBuilder.mockReturnValue(
			builderState(fakeQuery('table-current', 'builder')),
		);
		mockRebuildBuilder.mockReturnValue({
			queryData: [{ queryName: 'A' }],
			queryFormulas: [],
			queryTraceOperator: [{ queryName: 'T1', expression: 'A => B' }],
		} as unknown as Query['builder']);

		const { result } = renderHook(() =>
			usePanelKindChange({
				spec: makeSpec('signoz/TablePanel', {}, TABLE_QUERIES),
				panelType: PANEL_TYPES.TABLE,
				setSpec,
			}),
		);
		act(() => result.current.onChangePanelKind('signoz/GeoMapPanel'));

		const [persisted] = mockToPerses.mock.calls[0] as [Query];
		expect(persisted.builder.queryTraceOperator).toStrictEqual([]);
	});

	it('keeps the metric queries and formulas, one enabled, when switching to a Heatmap panel', () => {
		const setSpec = jest.fn();
		mockUseQueryBuilder.mockReturnValue(
			builderState(fakeQuery('ts-current', 'builder')),
		);
		mockRebuildBuilder.mockReturnValue(
			builderWithQueries(
				[
					{ queryName: 'A', disabled: false },
					{ queryName: 'B', disabled: false },
				],
				[{ queryName: 'F1', disabled: false }],
			),
		);

		const { result } = renderHook(() =>
			usePanelKindChange({
				spec: makeSpec('signoz/TimeSeriesPanel', {}, TABLE_QUERIES),
				panelType: PANEL_TYPES.TIME_SERIES,
				setSpec,
			}),
		);
		act(() => result.current.onChangePanelKind('signoz/HeatmapPanel'));

		const [persisted] = mockToPerses.mock.calls[0] as [Query];
		expect(
			persisted.builder.queryData.map(({ queryName, disabled }) => ({
				queryName,
				disabled,
			})),
		).toStrictEqual([
			{ queryName: 'A', disabled: false },
			{ queryName: 'B', disabled: true },
		]);
		expect(
			persisted.builder.queryFormulas.map(({ queryName, disabled }) => ({
				queryName,
				disabled,
			})),
		).toStrictEqual([{ queryName: 'F1', disabled: true }]);
	});

	it('keeps one traces query and drops the formulas when switching to a Heatmap panel', () => {
		const setSpec = jest.fn();
		mockUseQueryBuilder.mockReturnValue(
			builderState(fakeQuery('ts-current', 'builder')),
		);
		const traces = tracesBuilder('count()');
		mockRebuildBuilder.mockReturnValue({
			...traces,
			queryData: [
				{ ...traces.queryData[0], queryName: 'A', disabled: true },
				{ ...traces.queryData[0], queryName: 'B', disabled: false },
			],
			queryFormulas: [{ ...initialFormulaBuilderFormValues, queryName: 'F1' }],
		});

		const { result } = renderHook(() =>
			usePanelKindChange({
				spec: makeSpec('signoz/TimeSeriesPanel', {}, TABLE_QUERIES),
				panelType: PANEL_TYPES.TIME_SERIES,
				setSpec,
			}),
		);
		act(() => result.current.onChangePanelKind('signoz/HeatmapPanel'));

		const [persisted] = mockToPerses.mock.calls[0] as [Query];
		expect(persisted.builder.queryData.map((qd) => qd.queryName)).toStrictEqual([
			'B',
		]);
		expect(persisted.builder.queryFormulas).toStrictEqual([]);
	});

	it.each(['signoz/HeatmapPanel', 'signoz/DistributionPanel'] as const)(
		'keeps an enabled metric formula as the one output when switching to %s',
		(kind) => {
			const setSpec = jest.fn();
			mockUseQueryBuilder.mockReturnValue(
				builderState(fakeQuery('ts-current', 'builder')),
			);
			mockRebuildBuilder.mockReturnValue(
				builderWithQueries(
					[
						{ queryName: 'A', disabled: true },
						{ queryName: 'B', disabled: true },
					],
					[{ queryName: 'F1', disabled: false }],
				),
			);

			const { result } = renderHook(() =>
				usePanelKindChange({
					spec: makeSpec('signoz/TimeSeriesPanel', {}, TABLE_QUERIES),
					panelType: PANEL_TYPES.TIME_SERIES,
					setSpec,
				}),
			);
			act(() => result.current.onChangePanelKind(kind));

			const [persisted] = mockToPerses.mock.calls[0] as [Query];
			expect(
				persisted.builder.queryData.map(({ queryName, disabled }) => ({
					queryName,
					disabled,
				})),
			).toStrictEqual([
				{ queryName: 'A', disabled: true },
				{ queryName: 'B', disabled: true },
			]);
			expect(
				persisted.builder.queryFormulas.map(({ queryName, disabled }) => ({
					queryName,
					disabled,
				})),
			).toStrictEqual([{ queryName: 'F1', disabled: false }]);
		},
	);

	it.each(['signoz/HeatmapPanel', 'signoz/DistributionPanel'] as const)(
		'keeps one enabled PromQL and ClickHouse query when switching to %s',
		(kind) => {
			mockUseQueryBuilder.mockReturnValue(
				builderState({
					...initialQueriesMap.metrics,
					promql: ['A', 'B', 'C'].map((name) => ({
						...initialQueryPromQLData,
						name,
						disabled: name === 'A',
					})),
					clickhouse_sql: ['A', 'B'].map((name) => ({
						...initialClickHouseData,
						name,
						disabled: true,
					})),
				}),
			);

			const { result } = renderHook(() =>
				usePanelKindChange({
					spec: makeSpec('signoz/TimeSeriesPanel', {}, TABLE_QUERIES),
					panelType: PANEL_TYPES.TIME_SERIES,
					setSpec: jest.fn(),
				}),
			);
			act(() => result.current.onChangePanelKind(kind));

			const [persisted] = mockToPerses.mock.calls[0] as [Query];
			const summarize = (
				queries: { name: string; disabled: boolean }[],
			): { name: string; disabled: boolean }[] =>
				queries.map(({ name, disabled }) => ({ name, disabled }));
			expect(summarize(persisted.promql)).toStrictEqual([
				{ name: 'B', disabled: false },
			]);
			expect(summarize(persisted.clickhouse_sql)).toStrictEqual([
				{ name: 'A', disabled: false },
			]);
		},
	);

	it('leaves PromQL queries alone when switching to a non-bucket kind', () => {
		const promql = ['A', 'B'].map((name) => ({
			...initialQueryPromQLData,
			name,
		}));
		mockUseQueryBuilder.mockReturnValue(
			builderState({ ...initialQueriesMap.metrics, promql }),
		);

		const { result } = renderHook(() =>
			usePanelKindChange({
				spec: makeSpec('signoz/TimeSeriesPanel', {}, TABLE_QUERIES),
				panelType: PANEL_TYPES.TIME_SERIES,
				setSpec: jest.fn(),
			}),
		);
		act(() => result.current.onChangePanelKind('signoz/BarChartPanel'));

		const [persisted] = mockToPerses.mock.calls[0] as [Query];
		expect(persisted.promql).toStrictEqual(promql);
	});

	it('keeps an enabled query enabled ahead of a disabled one', () => {
		const setSpec = jest.fn();
		mockUseQueryBuilder.mockReturnValue(
			builderState(fakeQuery('ts-current', 'builder')),
		);
		mockRebuildBuilder.mockReturnValue(
			builderWithQueries([
				{ queryName: 'A', disabled: true },
				{ queryName: 'B', disabled: false },
			]),
		);

		const { result } = renderHook(() =>
			usePanelKindChange({
				spec: makeSpec('signoz/TimeSeriesPanel', {}, TABLE_QUERIES),
				panelType: PANEL_TYPES.TIME_SERIES,
				setSpec,
			}),
		);
		act(() => result.current.onChangePanelKind('signoz/DistributionPanel'));

		const [persisted] = mockToPerses.mock.calls[0] as [Query];
		expect(
			persisted.builder.queryData.map(({ queryName, disabled }) => ({
				queryName,
				disabled,
			})),
		).toStrictEqual([
			{ queryName: 'A', disabled: true },
			{ queryName: 'B', disabled: false },
		]);
	});

	it.each(['signoz/HeatmapPanel', 'signoz/DistributionPanel'] as const)(
		'keeps the field of a traces function aggregation when switching to %s',
		(kind) => {
			const setSpec = jest.fn();
			mockUseQueryBuilder.mockReturnValue(
				builderState(fakeQuery('ts-current', 'builder')),
			);
			mockRebuildBuilder.mockReturnValue(tracesBuilder('p99(duration_nano)'));

			const { result } = renderHook(() =>
				usePanelKindChange({
					spec: makeSpec('signoz/TimeSeriesPanel', {}, TABLE_QUERIES),
					panelType: PANEL_TYPES.TIME_SERIES,
					setSpec,
				}),
			);
			act(() => result.current.onChangePanelKind(kind));

			const [persisted] = mockToPerses.mock.calls[0] as [Query];
			expect(persisted.builder.queryData[0].aggregations).toMatchObject([
				{ expression: 'duration_nano' },
			]);
		},
	);

	it('wraps a traces heatmap field in a function when switching to a TimeSeries panel', () => {
		const setSpec = jest.fn();
		mockUseQueryBuilder.mockReturnValue(
			builderState(fakeQuery('heatmap-current', 'builder')),
		);
		mockRebuildBuilder.mockReturnValue(tracesBuilder('duration_nano'));

		const { result } = renderHook(() =>
			usePanelKindChange({
				spec: makeSpec('signoz/HeatmapPanel', {}, TABLE_QUERIES),
				panelType: PANEL_TYPES.HEATMAP,
				setSpec,
			}),
		);
		act(() => result.current.onChangePanelKind('signoz/TimeSeriesPanel'));

		const [persisted] = mockToPerses.mock.calls[0] as [Query];
		expect(persisted.builder.queryData[0].aggregations).toMatchObject([
			{ expression: 'p90(duration_nano)' },
		]);
	});

	it('swaps a percentile spatial aggregation for count when switching to a Heatmap panel', () => {
		const setSpec = jest.fn();
		mockUseQueryBuilder.mockReturnValue(
			builderState(fakeQuery('ts-current', 'builder')),
		);
		mockRebuildBuilder.mockReturnValue({
			queryData: [
				{
					queryName: 'A',
					spaceAggregation: 'p90',
					aggregations: [{ metricName: 'signoz_latency', spaceAggregation: 'p90' }],
				},
			],
			queryFormulas: [],
		} as unknown as Query['builder']);

		const { result } = renderHook(() =>
			usePanelKindChange({
				spec: makeSpec('signoz/TimeSeriesPanel', {}, TABLE_QUERIES),
				panelType: PANEL_TYPES.TIME_SERIES,
				setSpec,
			}),
		);
		act(() => result.current.onChangePanelKind('signoz/HeatmapPanel'));

		const [persisted] = mockToPerses.mock.calls[0] as [Query];
		const [queryData] = persisted.builder.queryData;
		expect(queryData.spaceAggregation).toBe('count');
		expect(queryData.aggregations?.[0]).toStrictEqual({
			metricName: 'signoz_latency',
			spaceAggregation: 'count',
		});
	});

	it('keeps the percentile of a disabled formula input when switching to a Heatmap panel', () => {
		const setSpec = jest.fn();
		mockUseQueryBuilder.mockReturnValue(
			builderState(fakeQuery('ts-current', 'builder')),
		);
		const p90Latency: MetricAggregation = {
			metricName: 'signoz_latency',
			temporality: '',
			timeAggregation: 'avg',
			spaceAggregation: 'p90',
		};
		mockRebuildBuilder.mockReturnValue(
			builderWithQueries(
				[
					{
						queryName: 'A',
						disabled: true,
						spaceAggregation: 'p90',
						aggregations: [p90Latency],
					},
				],
				[{ queryName: 'F1', disabled: false }],
			),
		);

		const { result } = renderHook(() =>
			usePanelKindChange({
				spec: makeSpec('signoz/TimeSeriesPanel', {}, TABLE_QUERIES),
				panelType: PANEL_TYPES.TIME_SERIES,
				setSpec,
			}),
		);
		act(() => result.current.onChangePanelKind('signoz/HeatmapPanel'));

		const [persisted] = mockToPerses.mock.calls[0] as [Query];
		const [queryData] = persisted.builder.queryData;
		expect(queryData.spaceAggregation).toBe('p90');
		expect(queryData.aggregations?.[0]).toStrictEqual(p90Latency);
	});

	it('draws a traces query over an enabled constant formula when switching to a Heatmap panel', () => {
		const setSpec = jest.fn();
		mockUseQueryBuilder.mockReturnValue(
			builderState(fakeQuery('ts-current', 'builder')),
		);
		const traces = tracesBuilder('count()');
		mockRebuildBuilder.mockReturnValue({
			...traces,
			queryData: [
				{ ...traces.queryData[0], queryName: 'A', disabled: true },
				{ ...traces.queryData[0], queryName: 'B', disabled: true },
			],
			queryFormulas: [
				{ ...initialFormulaBuilderFormValues, queryName: 'F1', expression: '42' },
			],
		});

		const { result } = renderHook(() =>
			usePanelKindChange({
				spec: makeSpec('signoz/TimeSeriesPanel', {}, TABLE_QUERIES),
				panelType: PANEL_TYPES.TIME_SERIES,
				setSpec,
			}),
		);
		act(() => result.current.onChangePanelKind('signoz/HeatmapPanel'));

		const [persisted] = mockToPerses.mock.calls[0] as [Query];
		expect(
			persisted.builder.queryData.map(({ queryName, disabled }) => [
				queryName,
				disabled,
			]),
		).toStrictEqual([['A', false]]);
		expect(persisted.builder.queryFormulas).toStrictEqual([]);
	});

	it.each([
		{
			name: 'a formula reading the traces query',
			formula: { expression: 'B', disabled: false },
			expected: { queries: [['A', false]], formulas: [] },
		},
		{
			name: 'a formula reading the metric query',
			formula: { expression: 'A * 2', disabled: false },
			expected: { queries: [['A', true]], formulas: [['F1', false]] },
		},
		{
			name: 'the enabled traces query',
			queries: { A: true, B: false },
			expected: { queries: [['B', false]], formulas: [] },
		},
		{
			name: 'the enabled metric query behind a disabled traces one',
			queries: { A: false, B: true },
			first: 'B',
			expected: { queries: [['A', false]], formulas: [] },
		},
	])(
		'keeps one signal when switching a mixed builder to a Distribution panel: $name',
		({ formula, queries = { A: true, B: true }, first = 'A', expected }) => {
			const setSpec = jest.fn();
			mockUseQueryBuilder.mockReturnValue(
				builderState(fakeQuery('ts-current', 'builder')),
			);
			const metrics = builderWithQueries(
				[{ queryName: 'A', disabled: queries.A }],
				formula ? [{ queryName: 'F1', ...formula }] : [],
			);
			const traces = {
				...tracesBuilder('count()').queryData[0],
				queryName: 'B',
				disabled: queries.B,
			};
			mockRebuildBuilder.mockReturnValue({
				...metrics,
				queryData:
					first === 'A'
						? [...metrics.queryData, traces]
						: [traces, ...metrics.queryData],
			});

			const { result } = renderHook(() =>
				usePanelKindChange({
					spec: makeSpec('signoz/HeatmapPanel', {}, TABLE_QUERIES),
					panelType: PANEL_TYPES.HEATMAP,
					setSpec,
				}),
			);
			act(() => result.current.onChangePanelKind('signoz/DistributionPanel'));

			const [persisted] = mockToPerses.mock.calls[0] as [Query];
			expect(
				persisted.builder.queryData.map(({ queryName, disabled }) => [
					queryName,
					disabled,
				]),
			).toStrictEqual(expected.queries);
			expect(
				persisted.builder.queryFormulas.map(({ queryName, disabled }) => [
					queryName,
					disabled,
				]),
			).toStrictEqual(expected.formulas);
		},
	);

	it('swaps count back for a percentile when a histogram leaves a Heatmap panel', () => {
		const setSpec = jest.fn();
		mockUseQueryBuilder.mockReturnValue(
			builderState(fakeQuery('heatmap-current', 'builder')),
		);
		mockRebuildBuilder.mockReturnValue({
			queryData: [
				{
					queryName: 'A',
					aggregateAttribute: { key: 'signoz_latency', type: 'Histogram' },
					spaceAggregation: 'count',
					aggregations: [
						{ metricName: 'signoz_latency', spaceAggregation: 'count' },
					],
				},
			],
			queryFormulas: [],
		} as unknown as Query['builder']);

		const { result } = renderHook(() =>
			usePanelKindChange({
				spec: makeSpec('signoz/HeatmapPanel', {}, TABLE_QUERIES),
				panelType: PANEL_TYPES.HEATMAP,
				setSpec,
			}),
		);
		act(() => result.current.onChangePanelKind('signoz/TimeSeriesPanel'));

		const [persisted] = mockToPerses.mock.calls[0] as [Query];
		const [queryData] = persisted.builder.queryData;
		expect(queryData.spaceAggregation).toBe('p90');
		expect(queryData.aggregations?.[0]).toStrictEqual({
			metricName: 'signoz_latency',
			spaceAggregation: 'p90',
		});
	});

	it('leaves a non-histogram metric on sum when it leaves a Heatmap panel', () => {
		const setSpec = jest.fn();
		mockUseQueryBuilder.mockReturnValue(
			builderState(fakeQuery('heatmap-current', 'builder')),
		);
		mockRebuildBuilder.mockReturnValue({
			queryData: [
				{
					queryName: 'A',
					aggregateAttribute: { key: 'signoz_calls_total', type: 'Sum' },
					spaceAggregation: 'sum',
					aggregations: [
						{ metricName: 'signoz_calls_total', spaceAggregation: 'sum' },
					],
				},
			],
			queryFormulas: [],
		} as unknown as Query['builder']);

		const { result } = renderHook(() =>
			usePanelKindChange({
				spec: makeSpec('signoz/HeatmapPanel', {}, TABLE_QUERIES),
				panelType: PANEL_TYPES.HEATMAP,
				setSpec,
			}),
		);
		act(() => result.current.onChangePanelKind('signoz/TimeSeriesPanel'));

		const [persisted] = mockToPerses.mock.calls[0] as [Query];
		expect(persisted.builder.queryData[0].spaceAggregation).toBe('sum');
	});

	it('coerces the query type when the new kind disallows it (promql → List)', () => {
		const setSpec = jest.fn();
		const promQuery = fakeQuery('prom', 'promql');
		mockUseQueryBuilder.mockReturnValue(builderState(promQuery));

		const { result } = renderHook(() =>
			usePanelKindChange({
				spec: makeSpec('signoz/TimeSeriesPanel', {}, TABLE_QUERIES),
				panelType: PANEL_TYPES.TIME_SERIES,
				setSpec,
			}),
		);
		act(() => result.current.onChangePanelKind('signoz/ListPanel'));

		// The hook asks the guard to resolve the active query type against the new kind…
		expect(mockResolveQueryType).toHaveBeenCalledWith(
			'signoz/ListPanel',
			'promql',
		);
		// …and the resolved type ('builder') lands on the rebuilt query.
		const [persisted] = mockToPerses.mock.calls[0] as [Query];
		expect(persisted.queryType).toBe('builder');
	});

	describe('AI query slot', () => {
		const logsQuery = initialQueriesMap[DataSource.LOGS];
		const QB_BUILDER = logsQuery.builder;
		const AI_BUILDER = getActiveBuilder(initialQueryAIWithType);
		const withBothSlots = (id: string, queryType: EQueryType): Query => ({
			...logsQuery,
			id,
			queryType,
			builder: QB_BUILDER,
			builder_ai_query: AI_BUILDER,
		});
		const lastRedirect = (state: ReturnType<typeof builderState>): Query =>
			state.redirectWithQueryBuilderData.mock.calls[
				state.redirectWithQueryBuilderData.mock.calls.length - 1
			][0] as Query;
		const lastSpec = (setSpec: jest.Mock): DashboardtypesPanelSpecDTO =>
			setSpec.mock.calls[setSpec.mock.calls.length - 1][0];

		beforeEach(() => {
			mockRebuildBuilder.mockImplementation((_type, builder) => builder);
		});

		it('rebuilds both builder slots for the new kind on a first visit', () => {
			const setSpec = jest.fn();
			const state = builderState(withBothSlots('q', EQueryType.AI_QUERY_BUILDER));
			mockUseQueryBuilder.mockReturnValue(state);
			mockResolveQueryType.mockReturnValue('builder_ai_query');

			const { result } = renderHook(() =>
				usePanelKindChange({
					spec: tableSpec,
					panelType: PANEL_TYPES.TABLE,
					setSpec,
				}),
			);
			act(() => result.current.onChangePanelKind('signoz/ListPanel'));

			const rebuilt = mockRebuildBuilder.mock.calls.map(([, builder]) => builder);
			expect(rebuilt).toStrictEqual([QB_BUILDER, AI_BUILDER]);
			const redirected = lastRedirect(state);
			expect(redirected.queryType).toBe('builder_ai_query');
			expect(redirected.builder.queryData[0].dataSource).toBe('logs');
			expect(redirected.builder_ai_query?.queryData[0].dataSource).toBe('traces');
		});

		it('falls back to Query Builder, keeping the AI query, when the new kind has no AI', () => {
			const setSpec = jest.fn();
			const state = builderState(withBothSlots('q', EQueryType.AI_QUERY_BUILDER));
			mockUseQueryBuilder.mockReturnValue(state);
			mockResolveQueryType.mockReturnValue('builder');

			const { result } = renderHook(() =>
				usePanelKindChange({
					spec: tableSpec,
					panelType: PANEL_TYPES.TABLE,
					setSpec,
				}),
			);
			act(() => result.current.onChangePanelKind('signoz/TimeSeriesPanel'));

			const redirected = lastRedirect(state);
			expect(redirected.queryType).toBe('builder');
			expect(redirected.builder.queryData[0].dataSource).toBe('logs');
			expect(redirected.builder_ai_query).toBeDefined();
		});

		it('restores a revisited kind on the tab in use, regenerating its preview queries', () => {
			const setSpec = jest.fn();
			let state = builderState(
				withBothSlots('table', EQueryType.AI_QUERY_BUILDER),
			);
			mockUseQueryBuilder.mockImplementation(() => state);
			mockResolveQueryType.mockReturnValue('builder_ai_query');

			const { result, rerender } = renderHook(
				(props: { spec: DashboardtypesPanelSpecDTO; panelType: PANEL_TYPES }) =>
					usePanelKindChange({ ...props, setSpec }),
				{ initialProps: { spec: tableSpec, panelType: PANEL_TYPES.TABLE } },
			);
			// Leave Table on AI; on List the user moves to Query Builder, then returns.
			act(() => result.current.onChangePanelKind('signoz/ListPanel'));
			state = builderState(withBothSlots('list', EQueryType.QUERY_BUILDER));
			mockResolveQueryType.mockReturnValue('builder');
			rerender({ spec: listSpec, panelType: PANEL_TYPES.LIST });
			act(() => result.current.onChangePanelKind('signoz/TablePanel'));

			const restored = lastRedirect(state);
			expect(restored.id).toBe('table');
			expect(restored.queryType).toBe('builder');
			expect(restored.builder).toBe(QB_BUILDER);
			expect(restored.builder_ai_query).toBe(AI_BUILDER);
			expect(lastSpec(setSpec).plugin.spec).toBe(TABLE_PLUGIN_SPEC);
			expect(lastSpec(setSpec).queries).toBe(CONVERTED);
		});

		it('re-seeds a revisited kind whose returning tab holds a signal it cannot author', () => {
			const setSpec = jest.fn();
			// A saved AI List: its unused builder slot is the default metrics query.
			let state = builderState({
				...withBothSlots('list', EQueryType.AI_QUERY_BUILDER),
				builder: initialQueriesMap[DataSource.METRICS].builder,
			});
			mockUseQueryBuilder.mockImplementation(() => state);
			mockResolveQueryType.mockReturnValue('builder_ai_query');

			const { result, rerender } = renderHook(
				(props: { spec: DashboardtypesPanelSpecDTO; panelType: PANEL_TYPES }) =>
					usePanelKindChange({ ...props, setSpec }),
				{ initialProps: { spec: listSpec, panelType: PANEL_TYPES.LIST } },
			);
			act(() => result.current.onChangePanelKind('signoz/TimeSeriesPanel'));
			state = builderState(withBothSlots('ts', EQueryType.QUERY_BUILDER));
			mockResolveQueryType.mockReturnValue('builder');
			rerender({
				spec: makeSpec('signoz/TimeSeriesPanel', {}, TABLE_QUERIES),
				panelType: PANEL_TYPES.TIME_SERIES,
			});
			act(() => result.current.onChangePanelKind('signoz/ListPanel'));

			const restored = lastRedirect(state);
			expect(restored.queryType).toBe('builder');
			expect(restored.builder).toBe(QB_BUILDER);
			const [persisted] = mockToPerses.mock.calls[
				mockToPerses.mock.calls.length - 1
			] as [Query];
			expect(persisted.builder).toBe(QB_BUILDER);
		});

		it('carries the AI query into a revisited kind that never had one', () => {
			const setSpec = jest.fn();
			let state = builderState(
				fakeQuery('table', 'builder', [{ dataSource: 'logs' }]),
			);
			mockUseQueryBuilder.mockImplementation(() => state);

			const { result, rerender } = renderHook(
				(props: { spec: DashboardtypesPanelSpecDTO; panelType: PANEL_TYPES }) =>
					usePanelKindChange({ ...props, setSpec }),
				{ initialProps: { spec: tableSpec, panelType: PANEL_TYPES.TABLE } },
			);
			// Leave Table on Query Builder; on List the user writes an AI query, then returns.
			act(() => result.current.onChangePanelKind('signoz/ListPanel'));
			state = builderState(withBothSlots('list', EQueryType.AI_QUERY_BUILDER));
			mockResolveQueryType.mockReturnValue('builder_ai_query');
			rerender({ spec: listSpec, panelType: PANEL_TYPES.LIST });
			act(() => result.current.onChangePanelKind('signoz/TablePanel'));

			const restored = lastRedirect(state);
			expect(restored.id).toBe('table');
			expect(restored.queryType).toBe('builder_ai_query');
			expect(restored.builder_ai_query).toStrictEqual(AI_BUILDER);
			expect(lastSpec(setSpec).queries).toBe(CONVERTED);
		});
	});

	it('restores the original kind verbatim on switch-back (reversibility)', () => {
		const setSpec = jest.fn();
		const tableQuery = fakeQuery('table-current', 'builder');
		const listQuery = fakeQuery('list-current', 'builder');
		let state = builderState(tableQuery);
		mockUseQueryBuilder.mockImplementation(() => state);

		const { result, rerender } = renderHook(
			(props: { spec: DashboardtypesPanelSpecDTO; panelType: PANEL_TYPES }) =>
				usePanelKindChange({ ...props, setSpec }),
			{ initialProps: { spec: tableSpec, panelType: PANEL_TYPES.TABLE } },
		);

		// Leave Table for List (stashes Table in its pristine state).
		act(() => result.current.onChangePanelKind('signoz/ListPanel'));

		// Parent re-renders as a List panel; the builder now holds the List query.
		state = builderState(listQuery);
		rerender({ spec: listSpec, panelType: PANEL_TYPES.LIST });

		// Switch back to Table → restored from the stash, not re-transformed.
		act(() => result.current.onChangePanelKind('signoz/TablePanel'));

		const restored = setSpec.mock.calls[
			setSpec.mock.calls.length - 1
		][0] as DashboardtypesPanelSpecDTO;
		expect(restored.plugin.kind).toBe('signoz/TablePanel');
		expect(restored.plugin.spec).toBe(TABLE_PLUGIN_SPEC);
		expect(restored.queries).toBe(TABLE_QUERIES);
		expect(state.redirectWithQueryBuilderData).toHaveBeenCalledWith(tableQuery);
		// The restore path must not run the query transform again.
		expect(mockRebuildBuilder).toHaveBeenCalledTimes(1);
	});
});
