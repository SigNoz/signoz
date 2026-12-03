import {
	KnownAssistantSurfaceDTO,
	type DataViewDTO,
} from '@signozhq/noz-client';
import {
	type DashboardtypesPanelDTO,
	DashboardtypesPanelKindDTO,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesPanelKind,
	DashboardtypesQueryPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesBuilderQuerySpecDTOKind as BuilderQueryKind,
	type Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5MetricAggregationDTO as MetricQuerySpec,
	Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5MetricAggregationDTOSignal as MetricSignal,
	Querybuildertypesv5RequestTypeDTO,
} from 'api/generated/services/sigNoz.schemas';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import type {
	CustomTimeType,
	Time,
} from 'container/TopNav/DateTimeSelectionV2/types';
import {
	createCustomTimeRange,
	NANO_SECOND_MULTIPLIER,
} from 'store/globalTime';
import { defaultGlobalTimeStore } from 'store/globalTime/globalTimeStore';
import { renderHook } from 'tests/test-utils';

import { useViewPanelAssistantPath } from '../ViewPanelModal/useViewPanelAssistantPath';

const SAVED_QUERY: MetricQuerySpec = {
	name: 'A',
	signal: MetricSignal.metrics,
};
const DRILLED_QUERY: MetricQuerySpec = {
	...SAVED_QUERY,
	filter: { expression: "service.name = 'checkout'" },
};

function latencyPanel(querySpec: MetricQuerySpec): DashboardtypesPanelDTO {
	return {
		kind: DashboardtypesPanelKindDTO.Panel,
		spec: {
			display: { name: 'P99 latency' },
			plugin: { kind: TimeSeriesPanelKind['signoz/TimeSeriesPanel'], spec: {} },
			queries: [
				{
					kind: Querybuildertypesv5RequestTypeDTO.time_series,
					spec: {
						plugin: {
							kind: BuilderQueryKind['signoz/BuilderQuery'],
							spec: querySpec,
						},
					},
				},
			],
		},
	};
}

const SAVED_PANEL = latencyPanel(SAVED_QUERY);
const WINDOW = { startMs: 1795928400000, endMs: 1795950000000 };
const CHART = {
	key: 'panel_chart',
	shape: 'timeseries',
	signal: 'metrics',
	focused: true,
};

function renderView(
	draft: DashboardtypesPanelDTO,
	interval: Time | CustomTimeType,
): void {
	renderHook(() =>
		useViewPanelAssistantPath({
			panel: SAVED_PANEL,
			panelId: 'p-latency',
			draft,
			interval,
			timeWindow: WINDOW,
		}),
	);
}

function chartView(): DataViewDTO | undefined {
	return snapshotAssistantContext({
		surface: KnownAssistantSurfaceDTO.dashboarddetail,
		activeViewPath: [],
	})?.activePaths?.[0].nodes[0].state?.dataViews?.[0];
}

describe('useViewPanelAssistantPath', () => {
	const initialTimeState = defaultGlobalTimeStore.getState();

	beforeEach(() => {
		defaultGlobalTimeStore.setState({ selectedTime: '1h' });
	});

	afterEach(() => {
		defaultGlobalTimeStore.setState(initialTimeState, true);
	});

	it("sends neither query nor window while the modal shows the saved panel over the page's range", () => {
		renderView(SAVED_PANEL, '1h');

		expect(chartView()).toStrictEqual(CHART);
	});

	it('sends the query the modal ran once a drilldown changes it', () => {
		renderView(latencyPanel(DRILLED_QUERY), '1h');

		expect(chartView()).toStrictEqual({
			...CHART,
			query: {
				requestType: 'time_series',
				compositeQuery: {
					queries: [{ type: 'builder_query', spec: DRILLED_QUERY }],
				},
			},
		});
	});

	it("sends no window while the modal shows the page's custom range", () => {
		defaultGlobalTimeStore.setState({
			selectedTime: createCustomTimeRange(
				WINDOW.startMs * NANO_SECOND_MULTIPLIER,
				WINDOW.endMs * NANO_SECOND_MULTIPLIER,
			),
		});

		renderView(SAVED_PANEL, 'custom');

		expect(chartView()).toStrictEqual(CHART);
	});

	it.each([
		['another preset', '6h', { preset: '6h' }],
		['a custom range', 'custom', {}],
	] as const)(
		"sends the modal's own window for %s",
		(_label, interval, preset) => {
			renderView(SAVED_PANEL, interval);

			expect(chartView()).toStrictEqual({
				...CHART,
				time: { mode: 'range', ...WINDOW, ...preset },
			});
		},
	);
});
