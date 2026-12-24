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

import { createTestPlot } from '../../../__tests__/fixtures/testPlot';
import { PlotContextProvider } from '../../../context/PlotContext';

import TooltipPlugin from '../TooltipPlugin';
import type { ChartClickData } from '../types';

const AT_SECONDS = 1795948200;

function createConfig(): {
	config: UPlotConfigBuilder;
	initPlot: (options?: { isHovered: boolean }) => uPlot;
} {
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
		initPlot: ({ isHovered } = { isHovered: true }): uPlot => {
			const plot = createTestPlot({
				over: document.createElement('div'),
				root: document.createElement('div'),
				data: [
					[AT_SECONDS, AT_SECONDS + 60],
					[412.5, 380],
					[95, 120],
				],
				series: [
					{},
					{ label: 'checkout', show: true },
					{ label: 'cart', show: true },
				],
				cursor: {
					event: new MouseEvent('mousemove'),
					left: 10,
					top: 10,
					idx: 0,
					idxs: [0, 0, 0],
				},
				posToVal: (): number => AT_SECONDS,
				setCursor: jest.fn(),
				setSeries: jest.fn(),
			});
			// uPlot's own setSeries call carries `focus`, which its Series type lacks.
			const focusChange = { show: true, focus: true };
			act(() => {
				hookOf('init')(plot, { width: 800, height: 400, series: [] }, plot.data);
				if (isHovered) {
					hookOf('setSeries')(plot, 1, focusChange);
				}
			});
			return plot;
		},
	};
}

function renderPinnablePlot(): {
	onPinChange: jest.MockedFunction<(clickData: ChartClickData | null) => void>;
	pin: () => void;
	plot: uPlot;
	rebuild: (options?: { isHovered: boolean }) => void;
	unmount: () => void;
} {
	const onPinChange = jest.fn() as jest.MockedFunction<
		(clickData: ChartClickData | null) => void
	>;
	const tooltip = (config: UPlotConfigBuilder): JSX.Element => (
		<PlotContextProvider>
			<TooltipPlugin
				config={config}
				render={({ selectSeries }): JSX.Element => (
					<div data-testid="tooltip-body">
						{selectSeries && (
							<button
								type="button"
								data-testid="pick-cart"
								onClick={(): void => selectSeries(2)}
							/>
						)}
					</div>
				)}
				canPinTooltip
				onPinChange={onPinChange}
			/>
		</PlotContextProvider>
	);
	const first = createConfig();
	const { rerender, unmount } = render(tooltip(first.config));
	const plot = first.initPlot();

	return {
		onPinChange,
		plot,
		pin: (): void => {
			act(() => {
				plot.over.dispatchEvent(new MouseEvent('click', { bubbles: true }));
			});
		},
		rebuild: (options): void => {
			const next = createConfig();
			rerender(tooltip(next.config));
			next.initPlot(options);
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

	it('moves the pin to a series picked from the pinned tooltip', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const { onPinChange, pin, plot } = renderPinnablePlot();
		expect(screen.queryByTestId('pick-cart')).not.toBeInTheDocument();
		pin();

		await user.click(await screen.findByTestId('pick-cart'));

		expect(plot.setSeries).toHaveBeenLastCalledWith(2, { focus: true });
		await waitFor(() =>
			expect(onPinChange).toHaveBeenLastCalledWith(
				expect.objectContaining({
					clickedDataTimestamp: AT_SECONDS,
					focusedSeries: expect.objectContaining({ seriesIndex: 2, value: 95 }),
				}),
			),
		);
		expect(screen.getByTestId('tooltip-plugin-container')).toHaveAttribute(
			'data-pinned',
			'true',
		);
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

	it('drops the hovered body when a rebuilt config brings a new plot', () => {
		const { rebuild } = renderPinnablePlot();
		expect(screen.getByTestId('tooltip-body')).toBeInTheDocument();

		rebuild({ isHovered: false });

		expect(screen.getByTestId('tooltip-plugin-container')).toBeInTheDocument();
		expect(screen.queryByTestId('tooltip-body')).not.toBeInTheDocument();
	});
});
