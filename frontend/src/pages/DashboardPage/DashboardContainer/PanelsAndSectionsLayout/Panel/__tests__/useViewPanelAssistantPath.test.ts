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
	DashboardtypesSourceDTO,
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
import { useDashboardFetchRequired } from 'pages/DashboardPage/DashboardContainer/hooks/useDashboardFetchRequired';

import { useViewPanelAssistantPath } from '../ViewPanelModal/useViewPanelAssistantPath';
import { dashboardFetch } from './dashboardFetchFixture';

jest.mock(
	'pages/DashboardPage/DashboardContainer/hooks/useDashboardFetchRequired',
);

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

function setPageToModalWindow(): void {
	defaultGlobalTimeStore.setState({
		selectedTime: createCustomTimeRange(
			WINDOW.startMs * NANO_SECOND_MULTIPLIER,
			WINDOW.endMs * NANO_SECOND_MULTIPLIER,
		),
	});
}

describe('useViewPanelAssistantPath', () => {
	const initialTimeState = defaultGlobalTimeStore.getState();

	beforeEach(() => {
		defaultGlobalTimeStore.setState({ selectedTime: '1h' });
		jest.mocked(useDashboardFetchRequired).mockReturnValue(dashboardFetch());
	});

	afterEach(() => {
		defaultGlobalTimeStore.setState(initialTimeState, true);
	});

	it("sends neither query nor window while the modal shows the saved panel over the page's window", () => {
		setPageToModalWindow();

		renderView(SAVED_PANEL, 'custom');

		expect(chartView()).toStrictEqual(CHART);
	});

	it('sends the query the modal ran once a drilldown changes it', () => {
		setPageToModalWindow();

		renderView(latencyPanel(DRILLED_QUERY), 'custom');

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

	it("sends a system dashboard's saved query, which the model can't fetch", () => {
		jest
			.mocked(useDashboardFetchRequired)
			.mockReturnValue(dashboardFetch(DashboardtypesSourceDTO.system));
		setPageToModalWindow();

		renderView(SAVED_PANEL, 'custom');

		expect(chartView()).toStrictEqual({
			...CHART,
			query: {
				requestType: 'time_series',
				compositeQuery: {
					queries: [{ type: 'builder_query', spec: SAVED_QUERY }],
				},
			},
		});
	});

	it.each([
		["the page's preset, fixed when the modal opened", '1h', { preset: '1h' }],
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
