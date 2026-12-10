import {
	EditorModeDTO,
	KnownAssistantSurfaceDTO,
	type PageContextDTO,
	KnownDataViewKeyDTO,
} from '@signozhq/noz-client';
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
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import { renderHook } from 'tests/test-utils';

import { hasPanelQueryChanged } from '../../utils/panelAssistantNode';
import { usePanelAssistantPath } from '../usePanelAssistantPath';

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

function snapshot(surface: KnownAssistantSurfaceDTO): PageContextDTO | null {
	return snapshotAssistantContext({ surface, activeViewPath: [] });
}

describe('usePanelAssistantPath', () => {
	it('sends a panel opened in View as a focused path with its chart and no query', () => {
		renderHook(() =>
			usePanelAssistantPath({
				panelId: 'p-latency',
				spec: LATENCY_PANEL,
				view: { key: KnownDataViewKeyDTO.panel_chart, withQuery: false },
			}),
		);

		expect(snapshot(KnownAssistantSurfaceDTO.dashboarddetail)).toStrictEqual({
			surface: KnownAssistantSurfaceDTO.dashboarddetail,
			activePaths: [
				{
					focused: true,
					nodes: [
						{
							target: PANEL_TARGET,
							state: { dataViews: [{ key: 'panel_chart', ...CHART_VIEW }] },
						},
					],
				},
			],
		});
	});

	it('sends the query the panel ran and its own window when asked', () => {
		const time = {
			mode: 'range' as const,
			startMs: 1795928400000,
			endMs: 1795950000000,
			preset: '6h',
		};
		renderHook(() =>
			usePanelAssistantPath({
				panelId: 'p-latency',
				spec: LATENCY_PANEL,
				view: { key: KnownDataViewKeyDTO.panel_chart, withQuery: true, time },
			}),
		);

		expect(
			snapshot(KnownAssistantSurfaceDTO.dashboarddetail)?.activePaths?.[0].nodes[0]
				.state?.dataViews,
		).toStrictEqual([
			{ key: 'panel_chart', ...CHART_VIEW, time, query: RAN_QUERY },
		]);
	});

	it('sends a panel being edited with its editor state and the preview query', () => {
		renderHook(() =>
			usePanelAssistantPath({
				panelId: 'p-latency',
				spec: LATENCY_PANEL,
				view: { key: KnownDataViewKeyDTO.panel_preview, withQuery: true },
				editor: { mode: EditorModeDTO.edit, dirty: true },
			}),
		);

		expect(snapshot(KnownAssistantSurfaceDTO.dashboardpaneleditor)).toStrictEqual(
			{
				surface: KnownAssistantSurfaceDTO.dashboardpaneleditor,
				activePaths: [
					{
						focused: true,
						nodes: [
							{
								target: PANEL_TARGET,
								state: {
									editor: { mode: 'edit', dirty: true },
									dataViews: [{ key: 'panel_preview', ...CHART_VIEW, query: RAN_QUERY }],
								},
							},
						],
					},
				],
			},
		);
	});

	it('sends a text panel and a new panel without what they lack', () => {
		renderHook(() =>
			usePanelAssistantPath({
				spec: {
					display: { name: '' },
					plugin: { kind: TextPanelKind['signoz/TextPanel'], spec: {} },
					queries: [],
				},
				editor: { mode: EditorModeDTO.create, dirty: true },
			}),
		);

		expect(
			snapshot(KnownAssistantSurfaceDTO.dashboardpaneleditor)?.activePaths,
		).toStrictEqual([
			{
				focused: true,
				nodes: [
					{
						target: { kind: 'dashboard_panel' },
						state: { editor: { mode: 'create', dirty: true } },
					},
				],
			},
		]);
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
