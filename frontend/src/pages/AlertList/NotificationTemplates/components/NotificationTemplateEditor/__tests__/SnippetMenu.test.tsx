import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import { HELPER_BLOCKS } from '../constants';
import SnippetMenu from '../SnippetMenu';
import type { TemplateSnippet } from '../types';

const renderMenu = (
	onInsert: (snippet: TemplateSnippet) => void,
	disabled = false,
): void => {
	render(
		<SnippetMenu
			label="Insert block"
			icon={<span />}
			snippets={HELPER_BLOCKS}
			onInsert={onInsert}
			disabled={disabled}
			testId="template-insert-block"
			itemTestId="template-block"
		/>,
	);
};

describe('SnippetMenu', () => {
	it('hands the clicked snippet to onInsert', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onInsert = jest.fn();
		renderMenu(onInsert);

		await user.click(screen.getByTestId('template-insert-block'));
		await user.click(await screen.findByTestId('template-block-if-else'));

		expect(onInsert).toHaveBeenCalledTimes(1);
		expect(onInsert).toHaveBeenCalledWith(
			HELPER_BLOCKS.find((block) => block.id === 'if-else'),
		);
	});

	it('stays closed when read-only', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		renderMenu(jest.fn(), true);

		const trigger = screen.getByTestId('template-insert-block');
		expect(trigger).toHaveAttribute('aria-disabled', 'true');
		await user.click(trigger);

		expect(screen.queryByTestId('template-block-if')).not.toBeInTheDocument();
	});
});
