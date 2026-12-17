import type {
	DashboardtypesPanelDTO,
	Querybuildertypesv5QueryRangeRequestDTO,
	QueryRangeV5200,
} from 'api/generated/services/sigNoz.schemas';
import { PanelMode } from 'lib/visualization/panels/types';
import type { PanelQueryData } from 'pages/DashboardPage/DashboardContainer/queryV5/types';
import { render } from 'tests/test-utils';

import type { AnyPanelInteractionProps } from '../../../types/interactions';
import type { BaseRendererProps } from '../../../types/rendererProps';
import BaseTimeSeriesPanelRenderer from '../Renderer';

/**
 * A refresh of a TimeSeries panel (same series, new response and time window) must
 * update the live uPlot instance in place; a structural change must still rebuild it.
 */

const TimeSeriesPanelRenderer = BaseTimeSeriesPanelRenderer as React.FC<
	BaseRendererProps & AnyPanelInteractionProps
>;

interface MockPlot {
	setData: jest.Mock;
	setScale: jest.Mock;
	destroy: jest.Mock;
	series: Record<string, unknown>[];
	/** The x scale's range function from the options the plot was created with. */
	xRange: () => [number, number];
}

const mockPlots: MockPlot[] = [];

// Wrap the shared uPlot mock (moduleNameMapper) to record each constructed plot.
jest.mock('uplot', () => {
	const actual = jest.requireActual('uplot');
	const Base = actual.default;
	function CountingUPlot(
		opts: {
			series?: Record<string, unknown>[];
			scales?: { x?: { range?: () => [number, number] } };
		},
		data: unknown,
		target: HTMLElement,
	): MockPlot {
		const inst = Base(opts, data, target);
		// Real uPlot keeps its own copies of the series options.
		inst.series = (opts.series ?? []).map((s) => ({ ...s }));
		inst.xRange = opts.scales?.x?.range;
		mockPlots.push(inst);
		return inst;
	}
	Object.assign(CountingUPlot, Base);
	return { __esModule: true, default: CountingUPlot };
});

jest.mock('hooks/useDimensions', () => ({
	useResizeObserver: (): { width: number; height: number } => ({
		width: 600,
		height: 300,
	}),
}));

window.ResizeObserver =
	window.ResizeObserver ||
	jest.fn().mockImplementation(() => ({
		disconnect: jest.fn(),
		observe: jest.fn(),
		unobserve: jest.fn(),
	}));

const PANEL = {
	kind: 'Panel',
	spec: {
		display: { name: 'P' },
		plugin: { kind: 'signoz/TimeSeriesPanel', spec: {} },
		queries: [],
	},
} as unknown as DashboardtypesPanelDTO;

const STEP_MS = 60_000;

/** One series per label value, three points ending at `endMs`; the last bucket is partial. */
function dataFor(endMs: number, services: string[]): PanelQueryData {
	const startMs = endMs - 15 * STEP_MS;
	const values = [2, 1, 0].map((back, i) => ({
		timestamp: endMs - back * STEP_MS,
		value: 10 + i,
		...(back === 0 ? { partial: true } : {}),
	}));
	return {
		response: {
			status: 'success',
			data: {
				type: 'time_series',
				meta: { stepIntervals: { A: 60 } },
				data: {
					results: [
						{
							queryName: 'A',
							aggregations: [
								{
									index: 0,
									alias: '',
									series: services.map((service) => ({
										labels: [{ key: { name: 'service.name' }, value: service }],
										values,
									})),
								},
							],
						},
					],
				},
			},
		} as unknown as QueryRangeV5200,
		requestPayload: {
			start: startMs,
			end: endMs,
		} as Querybuildertypesv5QueryRangeRequestDTO,
		legendMap: {},
	};
}

function renderer(data: PanelQueryData): JSX.Element {
	return (
		<TimeSeriesPanelRenderer
			panelId="panel-1"
			panel={PANEL}
			data={data}
			isFetching={false}
			error={null}
			onDragSelect={jest.fn()}
			panelMode={PanelMode.DASHBOARD_VIEW}
		/>
	);
}

const T0 = 1_700_000_000_000;

beforeEach(() => {
	mockPlots.length = 0;
});

describe('TimeSeriesPanelRenderer refresh', () => {
	it('updates the existing plot on a refresh with the same series', () => {
		const { rerender } = render(renderer(dataFor(T0, ['api', 'web'])));
		expect(mockPlots).toHaveLength(1);
		const plot = mockPlots[0];

		const next = T0 + 30_000;
		rerender(renderer(dataFor(next, ['api', 'web'])));

		expect(mockPlots).toHaveLength(1);
		expect(plot.destroy).not.toHaveBeenCalled();
		expect(plot.setData).toHaveBeenCalledTimes(1);
		const [timestamps] = plot.setData.mock.calls[0][0];
		expect(timestamps[timestamps.length - 1]).toBe(next / 1000);
		// uPlot re-ranges the x scale through `range` on setData; it follows the request
		// that produced the new data.
		expect(plot.xRange()).toStrictEqual([
			(next - 15 * STEP_MS) / 1000,
			next / 1000,
		]);
		// The partial-bucket marker moves to the new last bucket.
		expect(plot.series[1].partialTimestamps).toStrictEqual(
			new Set([next / 1000]),
		);
	});

	it('rebuilds the plot when the series set changes', () => {
		const { rerender } = render(renderer(dataFor(T0, ['api', 'web'])));
		expect(mockPlots).toHaveLength(1);

		rerender(renderer(dataFor(T0 + 30_000, ['api', 'web', 'worker'])));

		expect(mockPlots).toHaveLength(2);
		expect(mockPlots[0].destroy).toHaveBeenCalled();
	});

	it('rebuilds the plot when the panel spec changes', () => {
		const { rerender } = render(renderer(dataFor(T0, ['api'])));

		const changed = {
			...PANEL,
			spec: {
				...PANEL.spec,
				plugin: {
					kind: 'signoz/TimeSeriesPanel',
					spec: { formatting: { unit: 'ms' } },
				},
			},
		} as unknown as DashboardtypesPanelDTO;
		rerender(
			<TimeSeriesPanelRenderer
				panelId="panel-1"
				panel={changed}
				data={dataFor(T0, ['api'])}
				isFetching={false}
				error={null}
				onDragSelect={jest.fn()}
				panelMode={PanelMode.DASHBOARD_VIEW}
			/>,
		);

		expect(mockPlots).toHaveLength(2);
	});
});
