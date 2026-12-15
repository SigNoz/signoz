import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import { HELPER_BLOCKS } from '../constants';
import HelperBlocksMenu from '../HelperBlocksMenu';

describe('HelperBlocksMenu', () => {
	it('hands the clicked block to onInsert', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onInsert = jest.fn();
		render(<HelperBlocksMenu onInsert={onInsert} disabled={false} />);

		await user.click(screen.getByTestId('template-insert-block'));
		await user.click(await screen.findByTestId('template-block-if-else'));

		expect(onInsert).toHaveBeenCalledTimes(1);
		expect(onInsert).toHaveBeenCalledWith(
			HELPER_BLOCKS.find((block) => block.id === 'if-else'),
		);
	});

	it('stays closed when read-only', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<HelperBlocksMenu onInsert={jest.fn()} disabled />);

		const trigger = screen.getByTestId('template-insert-block');
		expect(trigger).toHaveAttribute('aria-disabled', 'true');
		await user.click(trigger);

		expect(screen.queryByTestId('template-block-if')).not.toBeInTheDocument();
	});
});
