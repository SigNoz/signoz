import {
	DashboardtypesPanelPluginKindDTO as PluginKind,
	Querybuildertypesv5RequestTypeDTO as RequestType,
} from 'api/generated/services/sigNoz.schemas';

import { toChartSpec } from '../utils';

const BUILDER_QUERY = {
	type: 'builder_query',
	spec: {
		name: 'A',
		signal: 'traces',
		aggregations: [{ expression: 'p99(duration_nano)' }],
	},
};

const query = (
	overrides: Record<string, unknown> = {},
): Record<string, unknown> => ({
	schemaVersion: 'v1',
	start: 1000,
	end: 2000,
	requestType: 'time_series',
	compositeQuery: { queries: [BUILDER_QUERY] },
	...overrides,
});

const payload = (
	overrides: Record<string, unknown> = {},
): Record<string, unknown> => ({
	title: 'p99 latency',
	kind: PluginKind['signoz/TimeSeriesPanel'],
	unit: 'ms',
	query: query(),
	...overrides,
});

describe('toChartSpec', () => {
	it('draws the query as it was run, over its own window', () => {
		expect(toChartSpec('chart-1', payload())).toMatchObject({
			id: 'chart-1',
			window: { startMs: 1000, endMs: 2000 },
			panel: {
				spec: {
					display: { name: 'p99 latency' },
					plugin: {
						kind: PluginKind['signoz/TimeSeriesPanel'],
						spec: { formatting: { unit: 'ms' } },
					},
					queries: [
						{
							kind: RequestType.time_series,
							spec: {
								plugin: {
									kind: 'signoz/CompositeQuery',
									spec: { queries: [BUILDER_QUERY] },
								},
							},
						},
					],
				},
			},
		});
	});

	it('asks for the result its chart type needs', () => {
		const chart = toChartSpec(
			'chart-1',
			payload({ kind: PluginKind['signoz/NumberPanel'] }),
		);

		expect(chart?.panel.spec.queries[0].kind).toBe(RequestType.scalar);
	});

	it.each([
		['an unknown chart type', { kind: 'signoz/FunnelPanel' }],
		['a text panel', { kind: PluginKind['signoz/TextPanel'] }],
		['no time range', { query: query({ start: undefined }) }],
		['no queries', { query: query({ compositeQuery: { queries: [] } }) }],
		[
			'raw ClickHouse SQL',
			{
				query: query({
					compositeQuery: {
						queries: [
							{ type: 'clickhouse_sql', spec: { name: 'A', query: 'SELECT 1' } },
						],
					},
				}),
			},
		],
	])('rejects %s', (_case, overrides) => {
		expect(toChartSpec('chart-1', payload(overrides))).toBeNull();
	});
});
