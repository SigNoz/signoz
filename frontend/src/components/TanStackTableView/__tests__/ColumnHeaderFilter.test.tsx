import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import ColumnHeaderFilter from '../ColumnHeaderFilter';

const TEST_ID = 'column-filter-email';

describe('ColumnHeaderFilter', () => {
	it('mounts its content only once the popover opens', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(
			<ColumnHeaderFilter label="Email" isActive={false} testId={TEST_ID}>
				<span data-testid="filter-content">values</span>
			</ColumnHeaderFilter>,
		);

		expect(screen.queryByTestId('filter-content')).not.toBeInTheDocument();

		await user.click(screen.getByTestId(TEST_ID));

		await expect(
			screen.findByTestId('filter-content'),
		).resolves.toHaveTextContent('values');
	});

	it.each([true, false])(
		'marks the slot active when isActive is %s',
		(isActive) => {
			render(
				<ColumnHeaderFilter label="Email" isActive={isActive} testId={TEST_ID}>
					<span />
				</ColumnHeaderFilter>,
			);

			expect(screen.getByTestId(`${TEST_ID}-slot`)).toHaveAttribute(
				'data-active',
				String(isActive),
			);
		},
	);

	it('keeps clicks inside the popover from reaching the header cell', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onHeaderClick = jest.fn();
		const onHeaderMouseDown = jest.fn();
		render(
			// eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
			<div onClick={onHeaderClick} onMouseDown={onHeaderMouseDown}>
				<ColumnHeaderFilter label="Email" isActive={false} testId={TEST_ID}>
					<button type="button" data-testid="filter-value">
						alice@acme.com
					</button>
				</ColumnHeaderFilter>
			</div>,
		);

		await user.click(screen.getByTestId(TEST_ID));
		await user.click(await screen.findByTestId('filter-value'));

		expect(onHeaderClick).not.toHaveBeenCalled();
		expect(onHeaderMouseDown).not.toHaveBeenCalled();
	});
});
