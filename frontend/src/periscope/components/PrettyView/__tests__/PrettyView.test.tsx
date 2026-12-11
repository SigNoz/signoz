import { render, screen, userEvent, waitFor } from 'tests/test-utils';
import { VISIBLE_ACTIONS } from 'pages/TraceDetailsV3/SpanDetailsPanel/constants';

import PrettyView from '../PrettyView';

const mockSetCopy = jest.fn();

jest.mock('react-use', () => ({
	...jest.requireActual('react-use'),
	useCopyToClipboard: (): [unknown, jest.Mock] => [{}, mockSetCopy],
}));

jest.mock('@signozhq/ui/toast', () => ({
	...jest.requireActual('@signozhq/ui/toast'),
	toast: { success: jest.fn(), danger: jest.fn() },
}));

describe('PrettyView', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	it('keeps a nested node expanded when one of its menu actions is picked', async () => {
		const user = userEvent.setup();
		render(
			<PrettyView
				data={{ resource: { 'service.name': 'checkout' } }}
				searchable={false}
			/>,
		);
		expect(screen.getByText(/checkout/)).toBeInTheDocument();

		await user.click(screen.getByTestId('pretty-view-actions-resource'));
		await user.click(await screen.findByRole('menuitem', { name: 'Copy Value' }));

		expect(screen.getByText(/checkout/)).toBeInTheDocument();
	});

	it('shows "View full value" and opens dialog for long leaf attribute values', async () => {
		const user = userEvent.setup();
		const longValue = 'x'.repeat(150);

		render(
			<PrettyView
				data={{ attributes: { 'http.url': longValue } }}
				searchable={false}
				visibleActions={{
					leaf: [...VISIBLE_ACTIONS.leaf],
					nested: [...VISIBLE_ACTIONS.nested],
				}}
			/>,
		);

		await user.click(
			screen.getByTestId('pretty-view-actions-attributes.http.url'),
		);
		const viewFullItem = await screen.findByRole('menuitem', {
			name: 'View full value',
		});
		await user.click(viewFullItem);

		const dialog = await screen.findByTestId('pretty-view-full-value-dialog');
		expect(dialog).toBeInTheDocument();
		expect(
			screen.getByTestId('pretty-view-full-value-content'),
		).toHaveTextContent(longValue);

		await user.click(screen.getByRole('button', { name: 'Copy Value' }));
		expect(mockSetCopy).toHaveBeenCalledWith(longValue);

		await user.click(screen.getByTestId('pretty-view-full-value-dialog-close'));
		await waitFor(() => {
			expect(
				screen.queryByTestId('pretty-view-full-value-dialog'),
			).not.toBeInTheDocument();
		});
	});

	it('does not show "View full value" for short single-line leaf values', async () => {
		const user = userEvent.setup();

		render(
			<PrettyView
				data={{ attributes: { 'http.method': 'GET' } }}
				searchable={false}
				visibleActions={{
					leaf: [...VISIBLE_ACTIONS.leaf],
					nested: [...VISIBLE_ACTIONS.nested],
				}}
			/>,
		);

		await user.click(
			screen.getByTestId('pretty-view-actions-attributes.http.method'),
		);
		await screen.findByRole('menuitem', { name: 'Copy Value' });
		expect(
			screen.queryByRole('menuitem', { name: 'View full value' }),
		).not.toBeInTheDocument();
	});

	it('hides "View full value" when excluded from visibleActions', async () => {
		const user = userEvent.setup();
		const longValue = 'y'.repeat(150);

		render(
			<PrettyView
				data={{ attributes: { 'db.statement': longValue } }}
				searchable={false}
				visibleActions={{ leaf: ['copy'], nested: ['copy'] }}
			/>,
		);

		await user.click(
			screen.getByTestId('pretty-view-actions-attributes.db.statement'),
		);
		await screen.findByRole('menuitem', { name: 'Copy Value' });
		expect(
			screen.queryByRole('menuitem', { name: 'View full value' }),
		).not.toBeInTheDocument();
	});
});
