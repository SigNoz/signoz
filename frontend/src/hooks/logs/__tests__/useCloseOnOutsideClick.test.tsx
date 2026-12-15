import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import { useCloseOnOutsideClick } from '../useCloseOnOutsideClick';

function Harness({
	enabled,
	onClose,
}: {
	enabled: boolean;
	onClose: () => void;
}): JSX.Element {
	useCloseOnOutsideClick(enabled, onClose);

	return (
		<div>
			<button type="button" data-testid="outside">
				outside
			</button>
			<div data-log-detail-ignore="true">
				<button type="button" data-testid="ignored-list">
					list
				</button>
			</div>
			<div className="drawer-popover">
				<button type="button" data-testid="ignored-popover">
					popover
				</button>
			</div>
			<div data-base-ui-portal>
				<button type="button" data-testid="ignored-portal">
					portal
				</button>
			</div>
		</div>
	);
}

describe('useCloseOnOutsideClick', () => {
	it('closes on a click outside', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onClose = jest.fn() as jest.MockedFunction<() => void>;
		render(<Harness enabled onClose={onClose} />);

		await user.click(screen.getByTestId('outside'));

		expect(onClose).toHaveBeenCalledTimes(1);
	});

	it.each(['ignored-list', 'ignored-popover', 'ignored-portal'])(
		'does not close on a click inside %s',
		async (testId) => {
			const user = userEvent.setup(NO_DELAY_USER_EVENT);
			const onClose = jest.fn() as jest.MockedFunction<() => void>;
			render(<Harness enabled onClose={onClose} />);

			await user.click(screen.getByTestId(testId));

			expect(onClose).not.toHaveBeenCalled();
		},
	);

	it('does nothing while disabled', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onClose = jest.fn() as jest.MockedFunction<() => void>;
		render(<Harness enabled={false} onClose={onClose} />);

		await user.click(screen.getByTestId('outside'));

		expect(onClose).not.toHaveBeenCalled();
	});

	it('stops listening after it is disabled', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onClose = jest.fn() as jest.MockedFunction<() => void>;
		const { rerender } = render(<Harness enabled onClose={onClose} />);
		rerender(<Harness enabled={false} onClose={onClose} />);

		await user.click(screen.getByTestId('outside'));

		expect(onClose).not.toHaveBeenCalled();
	});
});
