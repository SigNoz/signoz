import { render, screen } from '@testing-library/react';

import BlockingScreen from '../BlockingScreen';

describe('BlockingScreen', () => {
	it('takes the focus and makes the app behind it inert until it unmounts', () => {
		const root = document.createElement('div');
		root.id = 'root';
		document.body.append(root);

		const { unmount } = render(
			<BlockingScreen labelledBy="title" testId="blocking-screen">
				<h1 id="title">Workspace suspended</h1>
			</BlockingScreen>,
			{ container: root },
		);

		const dialog = screen.getByRole('dialog', { name: 'Workspace suspended' });
		expect(root).toHaveAttribute('inert');
		expect(root).not.toContainElement(dialog);
		expect(dialog).toHaveFocus();

		unmount();
		expect(root).not.toHaveAttribute('inert');
		root.remove();
	});
});
