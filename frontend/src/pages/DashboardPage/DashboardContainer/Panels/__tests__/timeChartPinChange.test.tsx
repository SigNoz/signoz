import { HitKind } from 'lib/uPlotV2/interaction/types';
import {
	DashboardtypesPanelKindDTO,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesAreaChartPanelSpecDTOKind as AreaChartKind,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesBarChartPanelSpecDTOKind as BarChartKind,
	DashboardtypesPanelPluginVariantGithubComSigNozSignozPkgTypesDashboardtypesTimeSeriesPanelSpecDTOKind as TimeSeriesKind,
	type QueryRangeV5200,
	Querybuildertypesv5RequestTypeDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { ChartClickData } from 'lib/uPlotV2/plugins/TooltipPlugin/types';
import type { ChartWrapperProps } from 'lib/visualization/charts/types';
import { PanelMode } from 'lib/visualization/panels/types';
import type { PanelQueryData } from 'pages/DashboardPage/DashboardContainer/queryV5/types';
import { act, render } from 'tests/test-utils';

import AreaChartPanelRenderer from '../kinds/AreaChartPanel/Renderer';
import BarPanelRenderer from '../kinds/BarChartPanel/Renderer';
import TimeSeriesPanelRenderer from '../kinds/TimeSeriesPanel/Renderer';
import type { PanelPin } from '../types/interactions';

const mockChartProps = jest.fn() as jest.MockedFunction<
	(props: Pick<ChartWrapperProps, 'onPinChange'>) => void
>;

jest.mock('lib/visualization/charts/TimeSeries/TimeSeries', () => ({
	__esModule: true,
	default: (props: Pick<ChartWrapperProps, 'onPinChange'>): JSX.Element => {
		mockChartProps(props);
		return <div />;
	},
}));

jest.mock('lib/visualization/charts/BarChart/BarChart', () => ({
	__esModule: true,
	default: (props: Pick<ChartWrapperProps, 'onPinChange'>): JSX.Element => {
		mockChartProps(props);
		return <div />;
	},
}));

jest.mock('hooks/useDimensions', () => ({
	...jest.requireActual('hooks/useDimensions'),
	useResizeObserver: (): { width: number; height: number } => ({
		width: 800,
		height: 400,
	}),
}));

const AT_SECONDS = 1795948200;

const RESPONSE: QueryRangeV5200 = {
	status: 'success',
	data: {
		type: Querybuildertypesv5RequestTypeDTO.time_series,
		data: {
			results: [
				{
					queryName: 'A',
					aggregations: [
						{
							index: 0,
							alias: '',
							series: [
								{
									labels: [{ key: { name: 'service.name' }, value: 'checkout' }],
									values: [{ timestamp: AT_SECONDS * 1000, value: 412.5 }],
								},
							],
						},
					],
				},
			],
		},
	},
};

const DATA: PanelQueryData = {
	response: RESPONSE,
	requestPayload: undefined,
	legendMap: {},
};

const CLICK: ChartClickData = {
	xValue: AT_SECONDS,
	yValue: 412.5,
	focusedSeries: {
		seriesIndex: 1,
		seriesName: 'checkout',
		value: 412.5,
		color: '#f00',
	},
	clickedDataTimestamp: AT_SECONDS,
	mouseX: 0,
	mouseY: 0,
	absoluteMouseX: 0,
	absoluteMouseY: 0,
	hit: { kind: HitKind.Series, key: 'series:1', data: { seriesIndex: 1 } },
};

const SHARED = {
	panelId: 'p-latency',
	data: DATA,
	isFetching: false,
	error: null,
	panelMode: PanelMode.DASHBOARD_VIEW,
};

const DISPLAY = { name: 'P99 latency' };
const SPEC = { formatting: { unit: 'ms' } };

type OnPinChange = (pin: PanelPin | null) => void;

const RENDERERS: [string, (onPinChange: OnPinChange) => void][] = [
	[
		'time series',
		(onPinChange): void => {
			render(
				<TimeSeriesPanelRenderer
					{...SHARED}
					onPinChange={onPinChange}
					panel={{
						kind: DashboardtypesPanelKindDTO.Panel,
						spec: {
							display: DISPLAY,
							plugin: { kind: TimeSeriesKind['signoz/TimeSeriesPanel'], spec: SPEC },
							queries: [],
						},
					}}
				/>,
			);
		},
	],
	[
		'bar',
		(onPinChange): void => {
			render(
				<BarPanelRenderer
					{...SHARED}
					onPinChange={onPinChange}
					panel={{
						kind: DashboardtypesPanelKindDTO.Panel,
						spec: {
							display: DISPLAY,
							plugin: { kind: BarChartKind['signoz/BarChartPanel'], spec: SPEC },
							queries: [],
						},
					}}
				/>,
			);
		},
	],
	[
		'area',
		(onPinChange): void => {
			render(
				<AreaChartPanelRenderer
					{...SHARED}
					onPinChange={onPinChange}
					panel={{
						kind: DashboardtypesPanelKindDTO.Panel,
						spec: {
							display: DISPLAY,
							plugin: { kind: AreaChartKind['signoz/AreaChartPanel'], spec: SPEC },
							queries: [],
						},
					}}
				/>,
			);
		},
	],
];

describe('time chart panels — pin change', () => {
	it.each(RENDERERS)(
		'%s panel reports the pinned point, then null once unpinned',
		(_name, renderPanel) => {
			const onPinChange = jest.fn() as jest.MockedFunction<OnPinChange>;
			renderPanel(onPinChange);
			const chartPinChange = mockChartProps.mock.lastCall?.[0].onPinChange;

			act(() => chartPinChange?.(CLICK));
			expect(onPinChange).toHaveBeenLastCalledWith({
				point: {
					kind: 'series_point',
					atMs: 1795948200000,
					value: 412.5,
					series: [{ name: 'service.name', value: 'checkout' }],
				},
			});

			act(() => chartPinChange?.(null));
			expect(onPinChange).toHaveBeenLastCalledWith(null);
		},
	);
});
