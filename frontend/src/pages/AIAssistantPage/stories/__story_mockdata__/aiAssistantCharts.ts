/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import {
	DashboardtypesPanelKindDTO as PanelKindDTO,
	DashboardtypesPanelPluginKindDTO as PluginKind,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesNumberPanelSpecDTOKind as NumberKind,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesKind,
	DashboardtypesQueryPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesBuilderQuerySpecDTOKind as BuilderQueryKind,
	DashboardtypesSourceDTO,
	Querybuildertypesv5QueryEnvelopeBuilderDTOType as BuilderEnvelopeType,
	Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5TraceAggregationDTOSignal as TraceSignal,
	Querybuildertypesv5RequestTypeDTO as RequestType,
	type DashboardtypesPanelDTO,
	type DashboardtypesPanelPluginDTO,
	type GetDashboardV2200,
} from 'api/generated/services/sigNoz.schemas';
import type { MessageBlock } from 'container/AIAssistant/types';
import type { MetricRangePayloadV5 } from 'types/api/v5/queryRange';

import {
	queryRangeV5ScalarResponse,
	queryRangeV5TimeSeriesResponse,
	timeSeriesPoints,
} from '@/storybook/msw/__story_mockdata__/queryRange';

/** What the panel Noz queried is: `removed` is one deleted from its dashboard since. */
export const CHART_PANELS = ['line', 'number', 'removed'] as const;

export type ChartPanel = (typeof CHART_PANELS)[number];

/** What an `ai-chart` block asks for: `invalid` is one written with a chart type SigNoz lacks. */
export const QUERY_CHARTS = ['line', 'bar', 'number', 'invalid'] as const;

export type QueryChart = (typeof QUERY_CHARTS)[number];

export const CHART_DASHBOARD_ID = 'dashboard-checkout-slos';

const PANEL_ID = 'checkout-p99';
const PANEL_TITLE = 'p99 latency by service';

const WINDOW = {
	start: Date.parse('2026-08-28T13:30:00Z'),
	end: Date.parse('2026-08-28T14:30:00Z'),
};

const panel = (
	plugin: DashboardtypesPanelPluginDTO,
	requestType: RequestType,
): DashboardtypesPanelDTO => ({
	kind: PanelKindDTO.Panel,
	spec: {
		display: { name: PANEL_TITLE },
		plugin,
		queries: [
			{
				kind: requestType,
				spec: {
					plugin: {
						kind: BuilderQueryKind['signoz/BuilderQuery'],
						spec: {
							name: 'A',
							signal: TraceSignal.traces,
							aggregations: [{ expression: 'p99(duration_nano)' }],
							groupBy:
								requestType === RequestType.time_series
									? [{ name: 'service.name' }]
									: undefined,
							legend: '{{service.name}}',
						},
					},
				},
			},
		],
	},
});

const PANELS: Record<ChartPanel, Record<string, DashboardtypesPanelDTO>> = {
	line: {
		[PANEL_ID]: panel(
			{
				kind: TimeSeriesKind['signoz/TimeSeriesPanel'],
				spec: { formatting: { unit: 'ms' } },
			},
			RequestType.time_series,
		),
	},
	number: {
		[PANEL_ID]: panel(
			{
				kind: NumberKind['signoz/NumberPanel'],
				spec: { formatting: { unit: 'ms' } },
			},
			RequestType.scalar,
		),
	},
	removed: {},
};

export const chartDashboardResponse = (
	chartPanel: ChartPanel,
): GetDashboardV2200 => ({
	status: 'success',
	data: {
		id: CHART_DASHBOARD_ID,
		orgId: 'storybook-org',
		name: 'Checkout SLOs',
		image: '/assets/Icons/circus-tent',
		schemaVersion: 'v6',
		source: DashboardtypesSourceDTO.user,
		locked: false,
		createdBy: 'ada@signoz.io',
		updatedBy: 'ada@signoz.io',
		createdAt: '2026-05-04T09:12:00Z',
		updatedAt: '2026-08-21T16:40:00Z',
		tags: [],
		spec: {
			display: { name: 'Checkout SLOs' },
			layouts: [],
			panels: PANELS[chartPanel],
			variables: [],
		},
	},
});

const SERIES = [
	{ service: 'checkout', base: 420, amplitude: 220 },
	{ service: 'payment', base: 260, amplitude: 150 },
	{ service: 'cart', base: 64, amplitude: 8 },
];

export const chartQueryResponse = (
	requestType?: RequestType,
): MetricRangePayloadV5 =>
	requestType === RequestType.scalar
		? queryRangeV5ScalarResponse(690.4)
		: queryRangeV5TimeSeriesResponse([
				{
					queryName: 'A',
					series: SERIES.map(({ service, base, amplitude }, seed) => ({
						labels: [{ key: { name: 'service.name' }, value: service }],
						values: timeSeriesPoints({ ...WINDOW, base, amplitude, seed }),
					})),
				},
			]);

/** The stream cuts a tool's text at 2,048 characters, so the result ends mid-JSON. */
const TOOL_TEXT = [
	`{"dashboard":{"id":"${CHART_DASHBOARD_ID}","title":"Checkout SLOs"},"notes":["window queried: 2026-08-28T13:30:00Z to 2026-08-28T14:30:00Z (Unix ms ${WINDOW.start} to ${WINDOW.end})"],"panel":{"id":"${PANEL_ID}","title":"${PANEL_TITLE}"},"query":{"compositeQuery":{"queries":[`,
	'…',
].join('');

export const savedPanelBlocks = (): MessageBlock[] => [
	{
		type: 'tool_call',
		toolCallId: 'call-saved-panel',
		toolName: 'mcp__signoz__signoz_query_dashboard_panel',
		displayText: 'Queried dashboard panel',
		toolInput: {
			dashboardId: CHART_DASHBOARD_ID,
			panel: PANEL_TITLE,
			timeRange: '1h',
		},
		result: { content: [{ type: 'text', text: TOOL_TEXT }] },
		success: true,
	},
	{
		type: 'text',
		content:
			'`checkout` p99 peaks at about **690 ms**, and `payment` rises with it. `cart` stays flat at about 64 ms.',
	},
];

const QUERY_CHART_KIND: Record<QueryChart, string> = {
	line: PluginKind['signoz/TimeSeriesPanel'],
	bar: PluginKind['signoz/BarChartPanel'],
	number: PluginKind['signoz/NumberPanel'],
	invalid: 'signoz/FunnelPanel',
};

/** The payload of an `ai-chart` block: the v5 query Noz ran, copied whole. */
export const queryChartPayload = (chart: QueryChart): unknown => ({
	title: 'p99 latency by service',
	kind: QUERY_CHART_KIND[chart],
	unit: 'ms',
	query: {
		schemaVersion: 'v1',
		start: WINDOW.start,
		end: WINDOW.end,
		requestType:
			chart === 'number' ? RequestType.scalar : RequestType.time_series,
		compositeQuery: {
			queries: [
				{
					type: BuilderEnvelopeType.builder_query,
					spec: {
						name: 'A',
						signal: TraceSignal.traces,
						aggregations: [{ expression: 'p99(duration_nano)' }],
						groupBy: chart === 'number' ? [] : [{ name: 'service.name' }],
						legend: '{{service.name}}',
					},
				},
			],
		},
	},
});
