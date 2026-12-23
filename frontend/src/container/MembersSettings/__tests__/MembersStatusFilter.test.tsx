import {
	fireEvent,
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	within,
} from 'tests/test-utils';

import { MEMBERS_DEFAULT_QUERY } from '../list.config';
import MembersStatusFilter from '../MembersStatusFilter';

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
		<MembersStatusFilter
			draft={MEMBERS_DEFAULT_QUERY}
			disabled={false}
			{...handlers}
		/>,
	);
	return handlers;
}

const statusInput = (): HTMLElement =>
	within(screen.getByTestId('members-filter-status')).getByRole('combobox');

describe('MembersStatusFilter', () => {
	it('stages a pick in the draft without running it', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const { setDraft, onApplyDraft } = renderFilter();

		await user.click(statusInput());
		await user.click(
			await screen.findByTestId('members-filter-status-option-deleted'),
		);

		expect(setDraft).toHaveBeenCalledWith(
			"status IN ['active', 'pending_invite', 'deleted']",
		);
		expect(onApplyDraft).not.toHaveBeenCalled();
	});

	it('runs the draft when the dropdown closes', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const { onApplyDraft } = renderFilter();

		await user.click(statusInput());
		await screen.findByTestId('members-filter-status-option-deleted');
		// rc-select reads `keyCode`, which user-event's Escape doesn't set.
		fireEvent.keyDown(statusInput(), { key: 'Escape', keyCode: 27 });

		expect(onApplyDraft).toHaveBeenCalledWith(MEMBERS_DEFAULT_QUERY);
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
