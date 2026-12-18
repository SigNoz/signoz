import { Drawer } from '@signozhq/ui/drawer';
import { render, screen, userEvent, waitFor } from 'tests/test-utils';

import CloseOnOutsidePress from '../CloseOnOutsidePress';

function renderDrawer(onClose: () => void): void {
	render(
		<>
			<button type="button" data-testid="page">
				page
			</button>
			<CloseOnOutsidePress isOpen onClose={onClose}>
				<Drawer
					type="inspector"
					stack="overlay"
					open
					onClose={onClose}
					title="Record"
					testId="record"
				>
					<button type="button" data-testid="inside">
						inside
					</button>
				</Drawer>
			</CloseOnOutsidePress>
		</>,
	);
}

describe('CloseOnOutsidePress', () => {
	it('closes the drawer on a press on the page, not on one inside it', async () => {
		const onClose = jest.fn() as jest.MockedFunction<() => void>;
		renderDrawer(onClose);

		await userEvent.click(screen.getByTestId('inside'));
		await new Promise((resolve) => {
			setTimeout(resolve);
		});
		expect(onClose).not.toHaveBeenCalled();

		await userEvent.click(screen.getByTestId('page'));
		await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
	});
});
