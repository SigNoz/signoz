import { render, screen } from 'tests/test-utils';

import TooltipFooter from '../TooltipFooter';

describe('TooltipFooter', () => {
	it('shows the click hint, or the pin hint when the click only pins', () => {
		const { unmount } = render(<TooltipFooter hint="Click for more actions" />);
		expect(screen.getByTestId('chart-tooltip-footer')).toHaveTextContent(
			/^Click for more actions$/,
		);
		unmount();

		render(<TooltipFooter />);
		expect(screen.getByTestId('chart-tooltip-footer')).toHaveTextContent(
			/^Click to pin the tooltip$/,
		);
	});

	it('renders nothing when the tooltip neither pins nor has a hint', () => {
		render(<TooltipFooter canPin={false} />);
		expect(screen.queryByTestId('chart-tooltip-footer')).not.toBeInTheDocument();
	});
});
