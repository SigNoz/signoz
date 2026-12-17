import {
	act,
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import { TOOLTIP_PIN_EXEMPT_PROPS } from '../types';
import { AT_SECONDS, renderPinnablePlot } from './pinnablePlot';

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
