import { UPlotConfigBuilder } from 'lib/uPlotV2/config/UPlotConfigBuilder';
import { act, render } from 'tests/test-utils';
import type uPlot from 'uplot';
import type { Hooks } from 'uplot';

import TooltipPlugin from '../TooltipPlugin';
import type { ChartClickData } from '../types';

export const AT_SECONDS = 1795948200;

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

/** A real TooltipPlugin over a fake plot that `pin` clicks; mock `lib/uPlotLib/plugins/onClickPlugin`, which needs a laid-out plot. */
export function renderPinnablePlot(): {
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
