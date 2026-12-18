import { render, screen } from 'tests/test-utils';

import TooltipFooter from '../TooltipFooter';

describe('TooltipFooter', () => {
	it('shows the click hint, or the pin hint when the click only pins', () => {
		const { unmount } = render(<TooltipFooter hint="Click for more actions" />);
		expect(screen.getByText('Click for more actions')).toBeInTheDocument();
		expect(
			screen.queryByText('Click to pin the tooltip'),
		).not.toBeInTheDocument();
		unmount();

		render(<TooltipFooter />);
		expect(screen.getByText('Click to pin the tooltip')).toBeInTheDocument();
	});

	it('renders nothing when the tooltip neither pins nor has a hint', () => {
		render(<TooltipFooter canPin={false} />);
		expect(screen.queryByTestId('chart-tooltip-footer')).not.toBeInTheDocument();
	});
});
