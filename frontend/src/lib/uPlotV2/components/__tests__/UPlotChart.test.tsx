import type { ReactNode } from 'react';
import { render } from '@testing-library/react';
import { screen } from 'tests/test-utils';
import { UPlotConfigBuilder } from 'lib/uPlotV2/config/UPlotConfigBuilder';
import type { AlignedData } from 'uplot';

import { PlotContextProvider } from '../../context/PlotContext';
import UPlotChart from '../UPlotChart/UPlotChart';

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

jest.mock('lib/visualization/panels/utils/legendVisibilityUtils', () => ({
	getStoredSeriesVisibility: jest.fn(),
	updateSeriesVisibilityToLocalStorage: jest.fn(),
}));

jest.mock('@sentry/react', () => ({
	ErrorBoundary: ({ children }: { children: ReactNode }): JSX.Element => (
		<>{children}</>
	),
}));

jest.mock('pages/ErrorBoundaryFallback/ErrorBoundaryFallback', () => ({
	__esModule: true,
	default: (): JSX.Element => <div>Error Fallback</div>,
}));

interface MockUPlotInstance {
	root: HTMLDivElement;
	setData: jest.Mock;
	setSize: jest.Mock;
	destroy: jest.Mock;
	batch: jest.Mock;
}

let instances: MockUPlotInstance[] = [];
const mockUPlotConstructor = jest.fn();

jest.mock('uplot', () => {
	function MockUPlot(
		opts: Record<string, unknown>,
		data: unknown,
		target: HTMLElement,
	): MockUPlotInstance {
		mockUPlotConstructor(opts, data, target);

		const rootEl = document.createElement('div');
		target.appendChild(rootEl);

		const inst: MockUPlotInstance = {
			root: rootEl,
			setData: jest.fn(),
			setSize: jest.fn(),
			destroy: jest.fn(),
			batch: jest.fn((fn: () => void) => fn()),
		};
		instances.push(inst);
		return inst;
	}

	MockUPlot.paths = {
		spline: jest.fn(() => jest.fn()),
		bars: jest.fn(() => jest.fn()),
		linear: jest.fn(() => jest.fn()),
		stepped: jest.fn(() => jest.fn()),
	};
	MockUPlot.tzDate = jest.fn();

	return { __esModule: true, default: MockUPlot };
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const createMockConfig = (): UPlotConfigBuilder => {
	return {
		getConfig: jest.fn().mockReturnValue({
			series: [{ value: (): string => '' }],
			axes: [],
			scales: {},
			hooks: {},
			cursor: {},
		}),
		getId: jest.fn().mockReturnValue(undefined),
		getShouldSaveSelectionPreference: jest.fn().mockReturnValue(false),
		getSeriesSpanGapsOptions: jest.fn().mockReturnValue([]),
		applyLiveState: jest.fn(),
	} as unknown as UPlotConfigBuilder;
};

const validData: AlignedData = [
	[1, 2, 3],
	[10, 20, 30],
];
const emptyData: AlignedData = [[]];

const Wrapper = ({ children }: { children: ReactNode }): JSX.Element => (
	<PlotContextProvider>{children}</PlotContextProvider>
);

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('UPlotChart', () => {
	beforeEach(() => {
		instances = [];
		mockUPlotConstructor.mockClear();
	});

	describe('when data is empty', () => {
		it('displays "No Data" message instead of the chart container', () => {
			render(
				<UPlotChart
					config={createMockConfig()}
					data={emptyData}
					width={600}
					height={400}
				/>,
				{ wrapper: Wrapper },
			);

			expect(screen.getByText('No Data')).toBeInTheDocument();
			expect(screen.queryByTestId('uplot-main-div')).not.toBeInTheDocument();
		});

		it('sizes the empty-state container to the given width and height', () => {
			render(
				<UPlotChart
					config={createMockConfig()}
					data={emptyData}
					width={750}
					height={350}
				/>,
				{ wrapper: Wrapper },
			);

			expect(screen.getByTestId('uplot-no-data')).toHaveStyle({
				width: '750px',
				height: '350px',
			});
		});

		it('does not create a uPlot instance', () => {
			render(
				<UPlotChart
					config={createMockConfig()}
					data={emptyData}
					width={600}
					height={400}
				/>,
				{ wrapper: Wrapper },
			);

			expect(mockUPlotConstructor).not.toHaveBeenCalled();
		});
	});

	describe('chart container', () => {
		it('renders children inside the chart wrapper', () => {
			render(
				<UPlotChart
					config={createMockConfig()}
					data={validData}
					width={600}
					height={400}
				>
					<div data-testid="tooltip-plugin">Tooltip</div>
				</UPlotChart>,
				{ wrapper: Wrapper },
			);

			expect(screen.getByTestId('tooltip-plugin')).toBeInTheDocument();
		});
	});

	describe('plot creation', () => {
		it('instantiates uPlot with floored dimensions and the container element', () => {
			render(
				<UPlotChart
					config={createMockConfig()}
					data={validData}
					width={600.9}
					height={400.2}
				/>,
				{ wrapper: Wrapper },
			);

			expect(mockUPlotConstructor).toHaveBeenCalledTimes(1);

			const [opts, data, target] = mockUPlotConstructor.mock.calls[0];
			expect(opts.width).toBe(600);
			expect(opts.height).toBe(400);
			expect(data).toBe(validData);
			expect(target).toBe(screen.getByTestId('uplot-main-div'));
		});

		it('merges config builder output into the uPlot options', () => {
			const config = createMockConfig();
			config.getConfig = jest.fn().mockReturnValue({
				series: [{ value: (): string => '' }],
				axes: [{ scale: 'y' }],
				scales: { y: {} },
				hooks: {},
				cursor: { show: true },
			});

			render(
				<UPlotChart
					config={config as unknown as UPlotConfigBuilder}
					data={validData}
					width={500}
					height={300}
				/>,
				{ wrapper: Wrapper },
			);

			const [opts] = mockUPlotConstructor.mock.calls[0];
			expect(opts.width).toBe(500);
			expect(opts.height).toBe(300);
			expect(opts.axes).toStrictEqual([{ scale: 'y' }]);
			expect(opts.cursor).toStrictEqual({ show: true });
		});

		it('skips creation when width or height is 0', () => {
			render(
				<UPlotChart
					config={createMockConfig()}
					data={validData}
					width={0}
					height={0}
				/>,
				{ wrapper: Wrapper },
			);

			expect(mockUPlotConstructor).not.toHaveBeenCalled();
		});
	});

	describe('lifecycle callbacks', () => {
		it('invokes plotRef with the uPlot instance after creation', () => {
			const plotRef = jest.fn();

			render(
				<UPlotChart
					config={createMockConfig()}
					data={validData}
					width={600}
					height={400}
					plotRef={plotRef}
				/>,
				{ wrapper: Wrapper },
			);

			expect(plotRef).toHaveBeenCalledTimes(1);
			expect(plotRef).toHaveBeenCalledWith(instances[0]);
		});

		it('destroys the instance and notifies callbacks when data becomes empty', () => {
			const plotRef = jest.fn();
			const onDestroy = jest.fn();
			const config = createMockConfig();

			const { rerender } = render(
				<UPlotChart
					config={config}
					data={validData}
					width={600}
					height={400}
					plotRef={plotRef}
					onDestroy={onDestroy}
				/>,
				{ wrapper: Wrapper },
			);

			const firstInstance = instances[0];
			plotRef.mockClear();

			rerender(
				<UPlotChart
					config={config}
					data={emptyData}
					width={600}
					height={400}
					plotRef={plotRef}
					onDestroy={onDestroy}
				/>,
			);

			expect(onDestroy).toHaveBeenCalledWith(firstInstance);
			expect(firstInstance.destroy).toHaveBeenCalled();
			expect(plotRef).toHaveBeenCalledWith(null);
			expect(screen.getByText('No Data')).toBeInTheDocument();
		});

		it('destroys the previous instance before creating a new one on config change', () => {
			const onDestroy = jest.fn();
			const config1 = createMockConfig();
			const config2 = createMockConfig();

			const { rerender } = render(
				<UPlotChart
					config={config1}
					data={validData}
					width={600}
					height={400}
					onDestroy={onDestroy}
				/>,
				{ wrapper: Wrapper },
			);

			const firstInstance = instances[0];

			rerender(
				<UPlotChart
					config={config2}
					data={validData}
					width={600}
					height={400}
					onDestroy={onDestroy}
				/>,
			);

			expect(onDestroy).toHaveBeenCalledWith(firstInstance);
			expect(firstInstance.destroy).toHaveBeenCalled();
			expect(instances).toHaveLength(2);
		});

		it('destroys the instance and notifies callbacks on unmount', () => {
			const plotRef = jest.fn();
			const onDestroy = jest.fn();

			const { unmount } = render(
				<UPlotChart
					config={createMockConfig()}
					data={validData}
					width={600}
					height={400}
					plotRef={plotRef}
					onDestroy={onDestroy}
				/>,
				{ wrapper: Wrapper },
			);

			const firstInstance = instances[0];
			plotRef.mockClear();

			unmount();

			expect(onDestroy).toHaveBeenCalledWith(firstInstance);
			expect(firstInstance.destroy).toHaveBeenCalledTimes(1);
			expect(plotRef).toHaveBeenCalledWith(null);
		});
	});

	describe('instance handle', () => {
		const hostOf = (call: number): HTMLElement & { __uplot?: unknown } =>
			mockUPlotConstructor.mock.calls[call][2];

		it('hangs the live instance on the container it was created on', () => {
			render(
				<UPlotChart
					config={createMockConfig()}
					data={validData}
					width={600}
					height={400}
				/>,
				{ wrapper: Wrapper },
			);

			expect(hostOf(0).__uplot).toBe(instances[0]);
		});

		it('clears the handle from that container on unmount', () => {
			const { unmount } = render(
				<UPlotChart
					config={createMockConfig()}
					data={validData}
					width={600}
					height={400}
				/>,
				{ wrapper: Wrapper },
			);
			const host = hostOf(0);

			unmount();

			expect(host.__uplot).toBeUndefined();
		});

		it('clears the handle from that container when the data becomes empty', () => {
			const config = createMockConfig();
			const { rerender } = render(
				<UPlotChart config={config} data={validData} width={600} height={400} />,
				{ wrapper: Wrapper },
			);
			const host = hostOf(0);

			rerender(
				<UPlotChart config={config} data={emptyData} width={600} height={400} />,
			);

			expect(host.__uplot).toBeUndefined();
		});
	});

	describe('spanGaps data transformation', () => {
		it('inserts null break points before passing data to uPlot when a gap exceeds the numeric threshold', () => {
			const config = createMockConfig();
			// gap 0→100 = 100 > threshold 50 → null inserted at midpoint x=50
			(config.getSeriesSpanGapsOptions as jest.Mock).mockReturnValue([
				{ spanGaps: 50 },
			]);
			const data: AlignedData = [
				[0, 100],
				[1, 2],
			];

			render(<UPlotChart config={config} data={data} width={600} height={400} />, {
				wrapper: Wrapper,
			});

			const [, receivedData] = mockUPlotConstructor.mock.calls[0];
			expect(receivedData[0]).toStrictEqual([0, 50, 100]);
			expect(receivedData[1]).toStrictEqual([1, null, 2]);
		});

		it('passes data through unchanged when no gap exceeds the numeric threshold', () => {
			const config = createMockConfig();
			// all gaps = 10, threshold = 50 → no insertions, same reference returned
			(config.getSeriesSpanGapsOptions as jest.Mock).mockReturnValue([
				{ spanGaps: 50 },
			]);
			const data: AlignedData = [
				[0, 10, 20],
				[1, 2, 3],
			];

			render(<UPlotChart config={config} data={data} width={600} height={400} />, {
				wrapper: Wrapper,
			});

			const [, receivedData] = mockUPlotConstructor.mock.calls[0];
			expect(receivedData).toBe(data);
		});

		it('transforms data passed to setData when data updates and a new gap exceeds the threshold', () => {
			const config = createMockConfig();
			(config.getSeriesSpanGapsOptions as jest.Mock).mockReturnValue([
				{ spanGaps: 50 },
			]);

			// initial render: gap 10 < 50, no transformation
			const initialData: AlignedData = [
				[0, 10],
				[1, 2],
			];
			// updated data: gap 100 > 50 → null inserted at midpoint x=50
			const newData: AlignedData = [
				[0, 100],
				[3, 4],
			];

			const { rerender } = render(
				<UPlotChart config={config} data={initialData} width={600} height={400} />,
				{ wrapper: Wrapper },
			);

			rerender(
				<UPlotChart config={config} data={newData} width={600} height={400} />,
			);

			const receivedData = instances[0].setData.mock.calls[0][0];
			expect(receivedData[0]).toStrictEqual([0, 50, 100]);
			expect(receivedData[1]).toStrictEqual([3, null, 4]);
		});
	});

	describe('prop updates', () => {
		it('calls setData without recreating the plot when only data changes', () => {
			const config = createMockConfig();
			const newData: AlignedData = [
				[4, 5, 6],
				[40, 50, 60],
			];

			const { rerender } = render(
				<UPlotChart config={config} data={validData} width={600} height={400} />,
				{ wrapper: Wrapper },
			);

			const inst = instances[0];

			rerender(
				<UPlotChart config={config} data={newData} width={600} height={400} />,
			);

			expect(inst.setData).toHaveBeenCalledWith(newData);
			expect(mockUPlotConstructor).toHaveBeenCalledTimes(1);
		});

		it('calls setSize with floored values when only dimensions change', () => {
			const config = createMockConfig();

			const { rerender } = render(
				<UPlotChart config={config} data={validData} width={600} height={400} />,
				{ wrapper: Wrapper },
			);

			const instance = instances[0];

			rerender(
				<UPlotChart
					config={config}
					data={validData}
					width={800.7}
					height={500.3}
				/>,
			);

			expect(instance.setSize).toHaveBeenCalledWith({ width: 800, height: 500 });
			expect(mockUPlotConstructor).toHaveBeenCalledTimes(1);
		});

		it('recreates the plot when config changes', () => {
			const config1 = createMockConfig();
			const config2 = createMockConfig();

			const { rerender } = render(
				<UPlotChart config={config1} data={validData} width={600} height={400} />,
				{ wrapper: Wrapper },
			);

			rerender(
				<UPlotChart config={config2} data={validData} width={600} height={400} />,
			);

			expect(mockUPlotConstructor).toHaveBeenCalledTimes(2);
		});

		it('applies the live state (x window, partial points) with the data in one batch', () => {
			const config = createMockConfig();
			const newData: AlignedData = [
				[4, 5, 6],
				[40, 50, 60],
			];

			const { rerender } = render(
				<UPlotChart config={config} data={validData} width={600} height={400} />,
				{ wrapper: Wrapper },
			);
			const inst = instances[0];

			rerender(
				<UPlotChart config={config} data={newData} width={600} height={400} />,
			);

			const { applyLiveState } = config as unknown as {
				applyLiveState: jest.Mock;
			};
			expect(inst.batch).toHaveBeenCalledTimes(1);
			expect(applyLiveState).toHaveBeenCalledWith(inst);
			expect(mockUPlotConstructor).toHaveBeenCalledTimes(1);
		});

		it('recreates the plot for the same config once data returns after an empty phase', () => {
			const config = createMockConfig();

			const { rerender } = render(
				<UPlotChart config={config} data={validData} width={600} height={400} />,
				{ wrapper: Wrapper },
			);
			rerender(
				<UPlotChart config={config} data={emptyData} width={600} height={400} />,
			);
			expect(instances[0].destroy).toHaveBeenCalledTimes(1);

			rerender(
				<UPlotChart config={config} data={validData} width={600} height={400} />,
			);

			expect(mockUPlotConstructor).toHaveBeenCalledTimes(2);
		});

		it('does nothing when all props remain the same', () => {
			const config = createMockConfig();

			const { rerender } = render(
				<UPlotChart config={config} data={validData} width={600} height={400} />,
				{ wrapper: Wrapper },
			);

			const instance = instances[0];

			rerender(
				<UPlotChart config={config} data={validData} width={600} height={400} />,
			);

			expect(mockUPlotConstructor).toHaveBeenCalledTimes(1);
			expect(instance.setData).not.toHaveBeenCalled();
			expect(instance.setSize).not.toHaveBeenCalled();
		});
	});
});
