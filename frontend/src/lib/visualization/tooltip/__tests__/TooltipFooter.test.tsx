import { DEFAULT_PIN_TOOLTIP_KEY } from 'lib/uPlotV2/plugins/TooltipPlugin/types';
import { render, screen, userEvent } from 'tests/test-utils';

import TooltipFooter from '../TooltipFooter';

describe('TooltipFooter', () => {
	it('shows the click hint and the pin hint while unpinned', () => {
		render(
			<TooltipFooter
				hint="Click to drilldown"
				isPinned={false}
				onUnpin={jest.fn()}
			/>,
		);

		expect(screen.getByText('Click to drilldown')).toBeInTheDocument();
		expect(screen.getByText('to pin the tooltip')).toBeInTheDocument();
		expect(screen.getByTestId('chart-tooltip-pin-key')).toHaveAttribute(
			'data-key',
			DEFAULT_PIN_TOOLTIP_KEY,
		);
		expect(screen.queryByTestId('chart-tooltip-unpin')).not.toBeInTheDocument();
	});

	it('drops the pin hint when pinning is off, and renders nothing with no hint either', () => {
		const { unmount } = render(
			<TooltipFooter
				hint="Click"
				canPin={false}
				isPinned={false}
				onUnpin={jest.fn()}
			/>,
		);
		expect(screen.queryByText('to pin the tooltip')).not.toBeInTheDocument();
		unmount();

		render(<TooltipFooter canPin={false} isPinned={false} onUnpin={jest.fn()} />);
		expect(screen.queryByTestId('chart-tooltip-footer')).not.toBeInTheDocument();
	});

	it('names a custom pin key', () => {
		render(<TooltipFooter pinKey="l" isPinned={false} onUnpin={jest.fn()} />);

		expect(screen.getByTestId('chart-tooltip-pin-key')).toHaveAttribute(
			'data-key',
			'l',
		);
	});

	it('while pinned, says how to unpin and offers the button', async () => {
		const onUnpin = jest.fn();
		render(
			<TooltipFooter hint="Click to drilldown" isPinned onUnpin={onUnpin} />,
		);

		expect(screen.getByText('to unpin')).toBeInTheDocument();
		expect(screen.getByTestId('chart-tooltip-escape-key')).toBeInTheDocument();
		expect(screen.queryByText('to pin the tooltip')).not.toBeInTheDocument();

		await userEvent.setup().click(screen.getByTestId('chart-tooltip-unpin'));
		expect(onUnpin).toHaveBeenCalledTimes(1);
	});
});
