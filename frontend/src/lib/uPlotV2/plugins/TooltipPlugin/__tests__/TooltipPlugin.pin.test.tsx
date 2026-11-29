import { UPlotConfigBuilder } from 'lib/uPlotV2/config/UPlotConfigBuilder';
import {
	act,
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';
import type uPlot from 'uplot';
import type { Hooks } from 'uplot';

import TooltipPlugin from '../TooltipPlugin';
import type { ChartClickData } from '../types';

jest.mock('lib/uPlotLib/plugins/onClickPlugin', () => ({
	getFocusedSeriesAtPosition: jest.fn(() => ({
		seriesIndex: 1,
		seriesName: 'checkout',
		value: 412.5,
		color: '#f00',
		show: true,
		isFocused: true,
	})),
}));

const AT_SECONDS = 1795948200;

const PLOT_WIDTH = 100;

type FakePlot = Pick<
	uPlot,
	| 'over'
	| 'data'
	| 'series'
	| 'cursor'
	| 'scales'
	| 'posToVal'
	| 'posToIdx'
	| 'valToPos'
	| 'setCursor'
>;

function createConfig(): {
	config: UPlotConfigBuilder;
	initPlot: () => uPlot;
	refresh: (nextData: uPlot.AlignedData, pinnedLeft: number) => void;
} {
	const config = new UPlotConfigBuilder({ id: 'panel-1' });
	const addHook = jest.spyOn(config, 'addHook');
	const hookOf = <T extends keyof Hooks.Defs>(
		type: T,
	): NonNullable<Hooks.Defs[T]> =>
		addHook.mock.calls.find(([name]) => name === type)?.[1] as NonNullable<
			Hooks.Defs[T]
		>;

	let plot: uPlot;
	let pinnedLeft = 10;

	return {
		config,
		refresh: (nextData, nextPinnedLeft): void => {
			pinnedLeft = nextPinnedLeft;
			act(() => {
				Object.assign(plot, { data: nextData });
				hookOf('draw')(plot);
			});
		},
		initPlot: (): uPlot => {
			const fakePlot: FakePlot = {
				over: document.createElement('div'),
				data: [
					[AT_SECONDS, AT_SECONDS + 60],
					[412.5, 380],
				],
				series: [{}, { label: 'checkout' }],
				cursor: { left: 10, top: 10 },
				scales: { x: { time: true } },
				posToVal: (): number => AT_SECONDS,
				posToIdx: (): number => 0,
				valToPos: (): number => pinnedLeft,
				setCursor: jest.fn(),
			};
			Object.defineProperty(fakePlot.over, 'clientWidth', { value: PLOT_WIDTH });
			plot = fakePlot as uPlot;
			const options: uPlot.Options = { width: 800, height: 400, series: [] };
			// uPlot's own setSeries call carries `focus`, which its Series type lacks.
			const focusChange = { show: true, focus: true };
			act(() => {
				hookOf('init')(plot, options, plot.data);
				hookOf('setSeries')(plot, 1, focusChange);
			});
			return plot;
		},
	};
}

function renderPinnablePlot(): {
	onPinChange: jest.MockedFunction<(clickData: ChartClickData | null) => void>;
	pin: () => void;
	refresh: (nextData: uPlot.AlignedData, pinnedLeft: number) => void;
	rebuild: () => void;
	unmount: () => void;
} {
	const onPinChange = jest.fn() as jest.MockedFunction<
		(clickData: ChartClickData | null) => void
	>;
	const tooltip = (config: UPlotConfigBuilder): JSX.Element => (
		<TooltipPlugin
			config={config}
			render={(): JSX.Element => <div />}
			canPinTooltip
			shouldPinOnClick={(): boolean => true}
			onPinChange={onPinChange}
		/>
	);
	const first = createConfig();
	const { rerender, unmount } = render(tooltip(first.config));
	const plot = first.initPlot();

	return {
		onPinChange,
		pin: (): void => {
			act(() => {
				plot.over.dispatchEvent(new MouseEvent('click', { bubbles: true }));
			});
		},
		refresh: first.refresh,
		rebuild: (): void => {
			const next = createConfig();
			rerender(tooltip(next.config));
			next.initPlot();
		},
		unmount,
	};
}

describe('TooltipPlugin — pin change', () => {
	it('reports the pinned point, then null once Escape unpins it', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const { onPinChange, pin } = renderPinnablePlot();
		expect(onPinChange).not.toHaveBeenCalled();

		pin();
		await waitFor(() =>
			expect(onPinChange).toHaveBeenLastCalledWith(
				expect.objectContaining({
					clickedDataTimestamp: AT_SECONDS,
					focusedSeries: expect.objectContaining({ seriesIndex: 1, value: 412.5 }),
				}),
			),
		);

		await user.keyboard('{Escape}');
		await waitFor(() => expect(onPinChange).toHaveBeenLastCalledWith(null));
	});

	it('reports null when the chart unmounts while pinned', async () => {
		const { onPinChange, pin, unmount } = renderPinnablePlot();
		pin();
		await waitFor(() => expect(onPinChange).toHaveBeenCalledTimes(1));

		unmount();

		expect(onPinChange).toHaveBeenLastCalledWith(null);
	});

	it('keeps reporting the pinned point when a refresh updates the plot in place', async () => {
		const { onPinChange, pin, refresh } = renderPinnablePlot();
		pin();
		await waitFor(() => expect(onPinChange).toHaveBeenCalledTimes(1));

		refresh(
			[
				[AT_SECONDS, AT_SECONDS + 60, AT_SECONDS + 120],
				[500, 380, 390],
			],
			5,
		);

		// Longer than the plugin's dismiss delay, so a late unpin would show up.
		await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
		expect(onPinChange).toHaveBeenCalledTimes(1);
		expect(onPinChange).toHaveBeenLastCalledWith(
			expect.objectContaining({
				clickedDataTimestamp: AT_SECONDS,
				focusedSeries: expect.objectContaining({ value: 412.5 }),
			}),
		);
		expect(screen.getByTestId('tooltip-plugin-container')).toHaveAttribute(
			'data-pinned',
			'true',
		);
	});

	it('reports null when a refresh moves the pinned point out of the window', async () => {
		const { onPinChange, pin, refresh } = renderPinnablePlot();
		pin();
		await waitFor(() => expect(onPinChange).toHaveBeenCalledTimes(1));

		refresh(
			[
				[AT_SECONDS + 60, AT_SECONDS + 120],
				[380, 390],
			],
			-5,
		);

		await waitFor(() => expect(onPinChange).toHaveBeenLastCalledWith(null));
		expect(onPinChange).toHaveBeenCalledTimes(2);
	});

	it('unpins and reports null when a structural change rebuilds the config', async () => {
		const { onPinChange, pin, rebuild } = renderPinnablePlot();
		pin();
		await waitFor(() => expect(onPinChange).toHaveBeenCalledTimes(1));

		rebuild();

		expect(onPinChange).toHaveBeenLastCalledWith(null);
		expect(screen.getByTestId('tooltip-plugin-container')).toHaveAttribute(
			'data-pinned',
			'false',
		);
	});
});
