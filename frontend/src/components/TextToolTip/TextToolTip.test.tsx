import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import TextToolTip from './index';

const PAST_OPEN_DELAY_MS = 1200;

async function hoverIcon(): Promise<void> {
	const user = userEvent.setup({
		advanceTimers: (ms) => jest.advanceTimersByTime(ms),
	});
	await user.hover(screen.getByRole('img'));
	act(() => {
		jest.advanceTimersByTime(PAST_OPEN_DELAY_MS);
	});
}

describe('TextToolTip', () => {
	beforeEach(() => {
		jest.useFakeTimers();
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	it('displays the tooltip when hovering over the icon', async () => {
		render(<TextToolTip text="Tooltip Text" />);
		expect(screen.queryByText('Tooltip Text')).not.toBeInTheDocument();

		await hoverIcon();

		expect(screen.getByText('Tooltip Text')).toBeInTheDocument();
	});

	it('links to the URL in a new tab', async () => {
		render(<TextToolTip text="Tooltip Text" url="https://example.com" />);

		await hoverIcon();

		const link = screen.getByRole('link', { name: 'here' });
		expect(link).toHaveAttribute('href', 'https://example.com');
		expect(link).toHaveAttribute('target', '_blank');
	});
});
