import { HitKind } from 'lib/uPlotV2/interaction/types';
import type { ChartClickData } from 'lib/uPlotV2/plugins/TooltipPlugin/types';
import type { PanelSeries } from 'pages/DashboardPage/DashboardContainer/queryV5/types';
import type { BuilderQuery } from 'types/api/v5/queryRange';

import {
	pickBuilderQueryName,
	resolveInteractionContext,
	resolveSeriesClickContext,
} from '../resolveContext';

// The v5 BuilderQuery union is too verbose to construct field-typed inline; cast at the boundary.
const builderQuery = (spec: Record<string, unknown>): BuilderQuery =>
	spec as unknown as BuilderQuery;

const grouped = (name: string, signal: string): BuilderQuery =>
	builderQuery({ name, signal, groupBy: [{ name: 'service.name' }] });

function panelSeries(overrides: Partial<PanelSeries> = {}): PanelSeries {
	return {
		queryName: 'A',
		legend: '',
		labels: { 'service.name': 'frontend' },
		kind: 'series',
		values: [],
		aggregation: { index: 0, alias: '' },
		...overrides,
	};
}

function chartClick(seriesIndex: number | null): ChartClickData {
	return {
		hit: { kind: HitKind.Series, key: 'series:1', data: { seriesIndex } },
		xValue: 0,
		yValue: 0,
		focusedSeries:
			seriesIndex === null
				? null
				: { seriesIndex, seriesName: 'frontend', value: 1, color: '#fff' },
		clickedDataTimestamp: 1_700_000_000,
		mouseX: 10,
		mouseY: 20,
		absoluteMouseX: 110,
		absoluteMouseY: 220,
	};
}

describe('resolveInteractionContext', () => {
	it('filters to the group-by values, dropping other labels and the legend backfill', () => {
		expect(
			resolveInteractionContext({
				panelId: 'p1',
				queryName: 'A',
				builderQueries: [grouped('A', 'traces')],
				labels: { 'service.name': 'frontend', __name__: 'http_requests' },
				timeRange: { startTime: 1, endTime: 2 },
				label: 'frontend',
				color: '#abc',
			}),
		).toStrictEqual({
			panelId: 'p1',
			queryName: 'A',
			signal: 'traces',
			filters: [
				{ filterKey: 'service.name', filterValue: 'frontend', operator: '=' },
			],
			timeRange: { startTime: 1, endTime: 2 },
			label: 'frontend',
			color: '#abc',
			cell: undefined,
		});
		expect(
			resolveInteractionContext({
				panelId: 'p1',
				queryName: 'A',
				builderQueries: [builderQuery({ name: 'A', signal: 'metrics' })],
				labels: { A: 'A' },
			})?.filters,
		).toStrictEqual([]);
	});

	it('filters group-by keys the point has no value for as missing', () => {
		expect(
			resolveInteractionContext({
				panelId: 'p1',
				queryName: 'A',
				builderQueries: [
					builderQuery({
						name: 'A',
						signal: 'logs',
						groupBy: [{ name: 'service.name' }, { name: 'region' }],
					}),
				],
				labels: { region: 'eu' },
				missingKeys: ['service.name', 'host.name'],
			})?.filters,
		).toStrictEqual([
			{ filterKey: 'region', filterValue: 'eu', operator: '=' },
			{ filterKey: 'service.name', filterValue: '', operator: 'NOT EXISTS' },
		]);
	});

	it('takes explicit filters and a cell as given, for a table row', () => {
		const filters = [
			{ filterKey: 'service.name', filterValue: 'frontend', operator: '=' },
		];
		const context = resolveInteractionContext({
			panelId: 'p1',
			queryName: 'A',
			builderQueries: [builderQuery({ name: 'A', signal: 'traces' })],
			filters,
			cell: { kind: 'group', key: 'service.name', value: 'frontend' },
		});
		expect(context?.filters).toBe(filters);
		expect(context?.cell).toStrictEqual({
			kind: 'group',
			key: 'service.name',
			value: 'frontend',
		});
	});

	it('resolves a formula without filters, on the signal it is computed from', () => {
		expect(
			resolveInteractionContext({
				panelId: 'p1',
				queryName: 'F1',
				builderQueries: [grouped('A', 'traces')],
				labels: { 'service.name': 'frontend' },
			}),
		).toMatchObject({ queryName: 'F1', signal: 'traces', filters: [] });
	});

	it('leaves the signal of a formula over mixed signals unset', () => {
		expect(
			resolveInteractionContext({
				panelId: 'p1',
				queryName: 'F1',
				builderQueries: [grouped('A', 'traces'), grouped('B', 'logs')],
			})?.signal,
		).toBeUndefined();
	});

	it('resolves nothing without a query', () => {
		expect(
			resolveInteractionContext({
				panelId: 'p1',
				queryName: undefined,
				builderQueries: [],
			}),
		).toBeNull();
		// Meter and unknown signals fall back to metrics, so an explorer always opens.
		expect(
			resolveInteractionContext({
				panelId: 'p1',
				queryName: 'A',
				builderQueries: [builderQuery({ name: 'A', signal: 'meter' })],
			})?.signal,
		).toBe('metrics');
	});
});

describe('pickBuilderQueryName', () => {
	it('takes the first name that is a builder query, skipping formulas', () => {
		const queries = [grouped('A', 'logs'), grouped('B', 'traces')];
		expect(pickBuilderQueryName(['F1', 'B', 'A'], queries)).toBe('B');
		expect(pickBuilderQueryName([undefined, 'A'], queries)).toBe('A');
		expect(pickBuilderQueryName(['F1', 'C'], queries)).toBeUndefined();
	});
});

describe('resolveSeriesClickContext', () => {
	const series = [
		panelSeries({ queryName: 'A' }),
		panelSeries({ queryName: 'B', labels: { 'service.name': 'cart' } }),
	];
	const builderQueries = [grouped('A', 'metrics'), grouped('B', 'logs')];

	it("maps uPlot's series index to the flattened series and windows the clicked step", () => {
		// uPlot series[0] is the x-axis, so data series start at 1.
		expect(
			resolveSeriesClickContext({
				panelId: 'p1',
				click: chartClick(2),
				series,
				builderQueries,
				stepIntervals: { B: 30 },
			}),
		).toMatchObject({
			queryName: 'B',
			signal: 'logs',
			filters: [{ filterKey: 'service.name', filterValue: 'cart', operator: '=' }],
			timeRange: { startTime: 1_700_000_000, endTime: 1_700_000_030 },
			label: 'frontend',
			color: '#fff',
		});
	});

	it('resolves nothing without a focused series, or off the series list', () => {
		expect(
			resolveSeriesClickContext({
				panelId: 'p1',
				click: chartClick(null),
				series,
				builderQueries,
			}),
		).toBeNull();
		expect(
			resolveSeriesClickContext({
				panelId: 'p1',
				click: chartClick(99),
				series,
				builderQueries,
			}),
		).toBeNull();
	});
});
