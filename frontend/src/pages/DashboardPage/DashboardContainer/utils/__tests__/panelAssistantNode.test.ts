import { EditorModeDTO, KnownDataViewKeyDTO } from '@signozhq/noz-client';
import {
	type DashboardtypesPanelSpecDTO,
	type DashboardtypesQueryDTO,
	type Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5MetricAggregationDTO as MetricQuerySpec,
	Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5MetricAggregationDTOSignal as MetricSignal,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTextPanelSpecDTOKind as TextPanelKind,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesPanelKind,
	DashboardtypesQueryPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesBuilderQuerySpecDTOKind as BuilderQueryKind,
	DashboardtypesQueryPluginVariantGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5CompositeQueryDTOKind as CompositeQueryKind,
	MetrictypesSpaceAggregationDTO,
	Querybuildertypesv5QueryEnvelopeBuilderDTOType,
	Querybuildertypesv5RequestTypeDTO,
} from 'api/generated/services/sigNoz.schemas';

import { hasPanelQueryChanged, toPanelNode } from '../panelAssistantNode';

const LATENCY_QUERY_SPEC: MetricQuerySpec = {
	name: 'A',
	signal: MetricSignal.metrics,
	aggregations: [
		{
			metricName: 'http.server.request.duration',
			spaceAggregation: MetrictypesSpaceAggregationDTO.p99,
		},
	],
};

const LATENCY_QUERY: DashboardtypesQueryDTO = {
	kind: Querybuildertypesv5RequestTypeDTO.time_series,
	spec: {
		plugin: {
			kind: BuilderQueryKind['signoz/BuilderQuery'],
			spec: LATENCY_QUERY_SPEC,
		},
	},
};

const LATENCY_PANEL: DashboardtypesPanelSpecDTO = {
	display: { name: 'P99 latency' },
	plugin: {
		kind: TimeSeriesPanelKind['signoz/TimeSeriesPanel'],
		spec: { formatting: { unit: 'ms' } },
	},
	queries: [LATENCY_QUERY],
};

const PANEL_TARGET = {
	kind: 'dashboard_panel',
	resourceId: 'p-latency',
	resourceName: 'P99 latency',
};

const CHART_VIEW = {
	shape: 'timeseries',
	signal: 'metrics',
	unit: 'ms',
	focused: true,
};

const RAN_QUERY = {
	requestType: 'time_series',
	compositeQuery: {
		queries: [{ type: 'builder_query', spec: LATENCY_QUERY_SPEC }],
	},
};

describe('toPanelNode', () => {
	it('builds a panel opened in View with its chart and no query', () => {
		expect(
			toPanelNode({
				panelId: 'p-latency',
				spec: LATENCY_PANEL,
				view: { key: KnownDataViewKeyDTO.panel_chart, sendQuery: false },
			}),
		).toStrictEqual({
			target: PANEL_TARGET,
			state: {
				editor: undefined,
				dataViews: [
					{
						key: 'panel_chart',
						...CHART_VIEW,
						time: undefined,
						selections: undefined,
						query: undefined,
					},
				],
			},
		});
	});

	it('adds the query the panel ran and its own window when asked', () => {
		const time = {
			mode: 'range' as const,
			startMs: 1795928400000,
			endMs: 1795950000000,
			preset: '6h',
		};

		expect(
			toPanelNode({
				panelId: 'p-latency',
				spec: LATENCY_PANEL,
				view: { key: KnownDataViewKeyDTO.panel_chart, sendQuery: true, time },
			}).state?.dataViews,
		).toStrictEqual([
			{
				key: 'panel_chart',
				...CHART_VIEW,
				time,
				selections: undefined,
				query: RAN_QUERY,
			},
		]);
	});

	it('builds a panel being edited with its editor state and the preview query', () => {
		expect(
			toPanelNode({
				panelId: 'p-latency',
				spec: LATENCY_PANEL,
				view: { key: KnownDataViewKeyDTO.panel_preview, sendQuery: true },
				editor: { mode: EditorModeDTO.edit, dirty: true },
			}),
		).toStrictEqual({
			target: PANEL_TARGET,
			state: {
				editor: { mode: 'edit', dirty: true },
				dataViews: [
					{
						key: 'panel_preview',
						...CHART_VIEW,
						time: undefined,
						selections: undefined,
						query: RAN_QUERY,
					},
				],
			},
		});
	});

	it('builds a text panel and a new panel without what they lack', () => {
		expect(
			toPanelNode({
				spec: {
					display: { name: '' },
					plugin: { kind: TextPanelKind['signoz/TextPanel'], spec: {} },
					queries: [],
				},
				editor: { mode: EditorModeDTO.create, dirty: true },
			}),
		).toStrictEqual({
			target: {
				kind: 'dashboard_panel',
				resourceId: undefined,
				resourceName: undefined,
			},
			state: { editor: { mode: 'create', dirty: true }, dataViews: undefined },
		});
	});
});

describe('hasPanelQueryChanged', () => {
	const compositeLatency: DashboardtypesQueryDTO = {
		kind: Querybuildertypesv5RequestTypeDTO.time_series,
		spec: {
			plugin: {
				kind: CompositeQueryKind['signoz/CompositeQuery'],
				spec: {
					queries: [
						{
							type: Querybuildertypesv5QueryEnvelopeBuilderDTOType.builder_query,
							spec: LATENCY_QUERY_SPEC,
						},
					],
				},
			},
		},
	};

	it('treats a query in another wrapper as unchanged, and a new filter as changed', () => {
		expect(hasPanelQueryChanged([LATENCY_QUERY], [compositeLatency])).toBe(false);
		expect(
			hasPanelQueryChanged(
				[LATENCY_QUERY],
				[
					{
						...LATENCY_QUERY,
						spec: {
							plugin: {
								kind: BuilderQueryKind['signoz/BuilderQuery'],
								spec: {
									...LATENCY_QUERY_SPEC,
									filter: { expression: "service.name = 'checkout'" },
								},
							},
						},
					},
				],
			),
		).toBe(true);
	});
});
