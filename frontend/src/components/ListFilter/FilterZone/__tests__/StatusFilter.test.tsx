import {
	fireEvent,
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	within,
} from 'tests/test-utils';

import StatusFilter from '../StatusFilter';

const DRAFT = "status IN ['active', 'pending_invite']";

const OPTIONS = [
	{ value: 'active', label: 'Active' },
	{ value: 'pending_invite', label: 'Invited' },
	{ value: 'deleted', label: 'Deleted' },
];

type DraftHandler = jest.MockedFunction<(next: string) => void>;

interface Handlers {
	setDraft: DraftHandler;
	onApplyDraft: DraftHandler;
}

function renderFilter(): Handlers {
	const handlers = {
		setDraft: jest.fn() as DraftHandler,
		onApplyDraft: jest.fn() as DraftHandler,
	};
	render(
		<StatusFilter
			draft={DRAFT}
			disabled={false}
			statusKey="status"
			options={OPTIONS}
			testId="filter-status"
			{...handlers}
		/>,
	);
	return handlers;
}

const statusInput = (): HTMLElement =>
	within(screen.getByTestId('filter-status')).getByRole('combobox');

describe('StatusFilter', () => {
	it('stages a pick in the draft without running it', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const { setDraft, onApplyDraft } = renderFilter();

		await user.click(statusInput());
		await user.click(await screen.findByTestId('filter-status-option-deleted'));

		expect(setDraft).toHaveBeenCalledWith(
			"status IN ['active', 'pending_invite', 'deleted']",
		);
		expect(onApplyDraft).not.toHaveBeenCalled();
	});

	it('runs the draft when the dropdown closes', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const { onApplyDraft } = renderFilter();

		await user.click(statusInput());
		await screen.findByTestId('filter-status-option-deleted');
		// rc-select reads `keyCode`, which user-event's Escape doesn't set.
		fireEvent.keyDown(statusInput(), { key: 'Escape', keyCode: 27 });

		expect(onApplyDraft).toHaveBeenCalledWith(DRAFT);
	});

	it('runs at once when a status tag is removed', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const { onApplyDraft } = renderFilter();

		// antd renders the tag's × aria-hidden.
		await user.click(
			within(screen.getByTitle('Active')).getByRole('img', {
				name: 'close',
				hidden: true,
			}),
		);

		expect(onApplyDraft).toHaveBeenCalledWith("status = 'pending_invite'");
	});
});
