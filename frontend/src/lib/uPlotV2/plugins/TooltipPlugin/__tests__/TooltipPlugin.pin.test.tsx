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
import { type ChartClickData, TOOLTIP_PIN_EXEMPT_PROPS } from '../types';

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

type FakePlot = Pick<
	uPlot,
	'over' | 'data' | 'series' | 'cursor' | 'posToVal' | 'posToIdx' | 'setCursor'
>;

function createConfig(): { config: UPlotConfigBuilder; initPlot: () => uPlot } {
	const config = new UPlotConfigBuilder({ id: 'panel-1' });
	const addHook = jest.spyOn(config, 'addHook');
	const hookOf = <T extends keyof Hooks.Defs>(
		type: T,
	): NonNullable<Hooks.Defs[T]> =>
		addHook.mock.calls.find(([name]) => name === type)?.[1] as NonNullable<
			Hooks.Defs[T]
		>;

	return {
		config,
		initPlot: (): uPlot => {
			const fakePlot: FakePlot = {
				over: document.createElement('div'),
				data: [
					[AT_SECONDS, AT_SECONDS + 60],
					[412.5, 380],
				],
				series: [{}, { label: 'checkout' }],
				cursor: { left: 10, top: 10 },
				posToVal: (): number => AT_SECONDS,
				posToIdx: (): number => 0,
				setCursor: jest.fn(),
			};
			const plot = fakePlot as uPlot;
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
		rebuild: (): void => {
			const next = createConfig();
			rerender(tooltip(next.config));
			next.initPlot();
		},
		unmount,
	};
}

describe('TooltipPlugin — pin change', () => {
	afterEach(() => {
		jest.useRealTimers();
	});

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

	it('unpins and reports null when a refetch rebuilds the config', async () => {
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

	it('stays pinned while the user clicks and types in a pin-exempt region', async () => {
		jest.useFakeTimers();
		const user = userEvent.setup({
			...NO_DELAY_USER_EVENT,
			advanceTimers: (ms) => jest.advanceTimersByTime(ms),
		});
		const { onPinChange, pin } = renderPinnablePlot();
		render(
			<div {...TOOLTIP_PIN_EXEMPT_PROPS}>
				<input data-testid="assistant-composer" />
			</div>,
		);
		pin();
		act(() => jest.runOnlyPendingTimers());
		expect(onPinChange).toHaveBeenCalledTimes(1);

		await user.click(screen.getByTestId('assistant-composer'));
		await user.keyboard('p');
		act(() => jest.runOnlyPendingTimers());

		expect(onPinChange).toHaveBeenCalledTimes(1);
	});
});
