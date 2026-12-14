import {
	KnownAssistantSurfaceDTO,
	type SeriesPointSelectionDTO,
} from '@signozhq/noz-client';
import {
	DashboardtypesPanelKindDTO,
	type DashboardtypesPanelDTO,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesKind,
	DashboardtypesQueryPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesBuilderQuerySpecDTOKind as BuilderQueryKind,
	DashboardtypesSourceDTO,
	DashboardtypesTimePreferenceDTO,
	type Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5MetricAggregationDTO as MetricQuerySpec,
	Querybuildertypesv5QueryBuilderQueryGithubComSigNozSignozPkgTypesQuerybuildertypesQuerybuildertypesv5MetricAggregationDTOSignal as MetricSignal,
	Querybuildertypesv5RequestTypeDTO,
} from 'api/generated/services/sigNoz.schemas';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import type { PanelPin } from 'pages/DashboardPage/DashboardContainer/Panels/types/rendererProps';
import { useDashboardFetchRequired } from 'pages/DashboardPage/DashboardContainer/hooks/useDashboardFetchRequired';
import { usePanelQuery } from 'pages/DashboardPage/DashboardContainer/hooks/usePanelQuery';
import { act, render } from 'tests/test-utils';

import Panel from '../Panel';
import { dashboardFetch } from './dashboardFetchFixture';

const mockPanelBodyProps = jest.fn() as jest.MockedFunction<
	(props: { onPinChange?: (pin: PanelPin | null) => void }) => void
>;

jest.mock(
	'pages/DashboardPage/DashboardContainer/hooks/useDashboardFetchRequired',
);
jest.mock('pages/DashboardPage/DashboardContainer/hooks/usePanelQuery', () => ({
	usePanelQuery: jest.fn(),
}));
jest.mock('../PanelHeader/PanelHeader', () => ({
	__esModule: true,
	default: (): null => null,
}));
jest.mock('../PanelBody/PanelBody', () => ({
	__esModule: true,
	default: (props: { onPinChange?: (pin: PanelPin | null) => void }): null => {
		mockPanelBodyProps(props);
		return null;
	},
}));
jest.mock('../hooks/useDrilldown', () => ({
	useDrilldown: (): unknown => ({
		enableDrillDown: false,
		contextMenuProps: {},
	}),
}));
jest.mock('../hooks/usePanelInteractions', () => ({
	usePanelInteractions: (): unknown => ({ dashboardPreference: undefined }),
}));
jest.mock('periscope/components/ContextMenu', () => ({
	__esModule: true,
	default: (): null => null,
}));

const PANEL: DashboardtypesPanelDTO = {
	kind: DashboardtypesPanelKindDTO.Panel,
	spec: {
		display: { name: 'P99 latency' },
		plugin: {
			kind: TimeSeriesKind['signoz/TimeSeriesPanel'],
			spec: { formatting: { unit: 'ms' } },
		},
		queries: [],
	},
};

const QUERY_SPEC: MetricQuerySpec = {
	name: 'A',
	signal: MetricSignal.metrics,
};

const PANEL_WITH_QUERY: DashboardtypesPanelDTO = {
	...PANEL,
	spec: {
		...PANEL.spec,
		queries: [
			{
				kind: Querybuildertypesv5RequestTypeDTO.time_series,
				spec: {
					plugin: {
						kind: BuilderQueryKind['signoz/BuilderQuery'],
						spec: QUERY_SPEC,
					},
				},
			},
		],
	},
};

const POINT: SeriesPointSelectionDTO = {
	kind: 'series_point',
	atMs: 1795948200000,
	value: 412.5,
	unit: 'ms',
};

// Five minutes ending well before now, as a panel fetched earlier and not refreshed.
const FETCHED_END_MS = 1795950000000;
const FETCHED_START_MS = FETCHED_END_MS - 5 * 60 * 1000;

function activePaths(): unknown {
	return snapshotAssistantContext({
		surface: KnownAssistantSurfaceDTO.dashboarddetail,
		activeViewPath: [],
	})?.activePaths;
}

function pinChange(pin: PanelPin | null): void {
	act(() => mockPanelBodyProps.mock.lastCall?.[0].onPinChange?.(pin));
}

describe('Panel — assistant context', () => {
	beforeEach(() => {
		jest.mocked(useDashboardFetchRequired).mockReturnValue(dashboardFetch());
		jest.mocked(usePanelQuery).mockReturnValue({
			data: { response: undefined, requestPayload: undefined, legendMap: {} },
			isLoading: false,
			isFetching: false,
			isPreviousData: false,
			error: null,
			refetch: jest.fn(),
			cancelQuery: jest.fn(),
		});
	});

	it('sends the pinned panel as the focused path with its point, and drops it on unpin', () => {
		render(<Panel panel={PANEL} panelId="p-latency" />);
		expect(activePaths()).toBeUndefined();

		pinChange({ point: POINT });
		expect(activePaths()).toStrictEqual([
			{
				focused: true,
				nodes: [
					{
						target: {
							kind: 'dashboard_panel',
							resourceId: 'p-latency',
							resourceName: 'P99 latency',
						},
						state: {
							dataViews: [
								{
									key: 'panel_chart',
									shape: 'timeseries',
									unit: 'ms',
									focused: true,
									selections: [POINT],
								},
							],
						},
					},
				],
			},
		]);

		pinChange(null);
		expect(activePaths()).toBeUndefined();
	});

	it('sends the panel without a point when no series was under the cursor', () => {
		render(<Panel panel={PANEL} panelId="p-latency" />);

		pinChange({});

		expect(activePaths()).toStrictEqual([
			{
				focused: true,
				nodes: [
					{
						target: {
							kind: 'dashboard_panel',
							resourceId: 'p-latency',
							resourceName: 'P99 latency',
						},
						state: {
							dataViews: [
								{ key: 'panel_chart', shape: 'timeseries', unit: 'ms', focused: true },
							],
						},
					},
				],
			},
		]);
	});
	it("sends a system dashboard panel's query with its point, since the model can't fetch it", () => {
		jest
			.mocked(useDashboardFetchRequired)
			.mockReturnValue(dashboardFetch(DashboardtypesSourceDTO.system));
		render(<Panel panel={PANEL_WITH_QUERY} panelId="p-latency" />);

		pinChange({ point: POINT });

		expect(activePaths()).toStrictEqual([
			{
				focused: true,
				nodes: [
					{
						target: {
							kind: 'dashboard_panel',
							resourceId: 'p-latency',
							resourceName: 'P99 latency',
						},
						state: {
							dataViews: [
								{
									key: 'panel_chart',
									shape: 'timeseries',
									signal: 'metrics',
									unit: 'ms',
									focused: true,
									selections: [POINT],
									query: {
										requestType: 'time_series',
										compositeQuery: {
											queries: [{ type: 'builder_query', spec: QUERY_SPEC }],
										},
									},
								},
							],
						},
					},
				],
			},
		]);
	});

	it('sends the window a panel with its own time preference fetched', () => {
		jest.mocked(usePanelQuery).mockReturnValue({
			data: {
				response: undefined,
				requestPayload: { start: FETCHED_START_MS, end: FETCHED_END_MS },
				legendMap: {},
			},
			isLoading: false,
			isFetching: false,
			isPreviousData: false,
			error: null,
			refetch: jest.fn(),
			cancelQuery: jest.fn(),
		});
		const panel: DashboardtypesPanelDTO = {
			...PANEL,
			spec: {
				...PANEL.spec,
				plugin: {
					kind: TimeSeriesKind['signoz/TimeSeriesPanel'],
					spec: {
						formatting: { unit: 'ms' },
						visualization: {
							timePreference: DashboardtypesTimePreferenceDTO.last_5_min,
						},
					},
				},
			},
		};
		render(<Panel panel={panel} panelId="p-latency" />);

		pinChange({ point: POINT });

		expect(activePaths()).toStrictEqual([
			{
				focused: true,
				nodes: [
					{
						target: {
							kind: 'dashboard_panel',
							resourceId: 'p-latency',
							resourceName: 'P99 latency',
						},
						state: {
							dataViews: [
								{
									key: 'panel_chart',
									shape: 'timeseries',
									unit: 'ms',
									focused: true,
									time: {
										mode: 'range',
										startMs: FETCHED_START_MS,
										endMs: FETCHED_END_MS,
									},
									selections: [POINT],
								},
							],
						},
					},
				],
			},
		]);
	});
});
