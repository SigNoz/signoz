import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import { HELPER_BLOCKS } from '../constants';
import NotificationTemplateEditor from '../NotificationTemplateEditor';

const IF_BLOCK = HELPER_BLOCKS.find((block) => block.id === 'if');

describe('NotificationTemplateEditor', () => {
	it('inserts the picked helper block into the body', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onChange = jest.fn();
		render(<NotificationTemplateEditor value="" onChange={onChange} />);

		await user.click(screen.getByTestId('template-insert-block'));
		await user.click(await screen.findByTestId('template-block-if'));

		await waitFor(() =>
			expect(onChange).toHaveBeenLastCalledWith(
				expect.stringContaining(IF_BLOCK?.text ?? 'missing'),
			),
		);
	});

	it('hides and shows the template help', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<NotificationTemplateEditor value="" onChange={jest.fn()} />);

		expect(screen.getByTestId('template-help-sidebar')).toBeInTheDocument();
		await user.click(screen.getByTestId('template-help-toggle'));
		expect(screen.queryByTestId('template-help-sidebar')).not.toBeInTheDocument();
		await user.click(screen.getByTestId('template-help-toggle'));
		expect(screen.getByTestId('template-help-sidebar')).toBeInTheDocument();
	});
});
