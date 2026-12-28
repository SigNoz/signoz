import {
	InputModeDTO,
	InputStatusDTO,
	type ThreadInputDTO,
} from '@signozhq/noz-client';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	within,
} from 'tests/test-utils';

import type {
	FollowUpEdit,
	UseFollowUpEditReturn,
	UseThreadInputsReturn,
} from '../../../types';
import ThreadInputs from '../ThreadInputs';

const queued: ThreadInputDTO = {
	inputId: 'next',
	executionId: 'run',
	mode: InputModeDTO.queue,
	status: InputStatusDTO.queued,
	content: 'Compare with yesterday',
	revision: 1,
};

type Inputs = UseThreadInputsReturn;
const start = jest.fn() as jest.MockedFunction<UseFollowUpEditReturn['start']>;
const remove = jest.fn() as jest.MockedFunction<Inputs['remove']>;
const send = jest.fn() as jest.MockedFunction<Inputs['send']>;

function renderInputs(
	inputs: Partial<Inputs>,
	editing: FollowUpEdit | null = null,
): ReturnType<typeof userEvent.setup> {
	render(
		<ThreadInputs
			canSend
			edit={{ editing, start }}
			inputs={{
				items: [],
				isLoaded: true,
				isChecking: false,
				canSubmit: true,
				isSaving: false,
				error: null,
				submit: jest.fn(),
				edit: jest.fn(),
				remove,
				send,
				...inputs,
			}}
		/>,
	);
	return userEvent.setup(NO_DELAY_USER_EVENT);
}

beforeEach(() => {
	jest.clearAllMocks();
	remove.mockResolvedValue(true);
	send.mockResolvedValue(true);
});

it('keeps server order and only edits or removes pending items', async () => {
	const sending: ThreadInputDTO = {
		...queued,
		inputId: 'first',
		status: InputStatusDTO.sending,
		content: 'Check logs',
	};
	const user = renderInputs({ items: [sending, queued] });
	expect(screen.getByTestId('ai-thread-inputs')).toHaveTextContent(
		/^Sending…Check logsCompare with yesterday$/,
	);
	expect(screen.queryByTestId('ai-input-edit-first')).not.toBeInTheDocument();
	expect(screen.queryByTestId('ai-input-remove-first')).not.toBeInTheDocument();
	await user.click(screen.getByTestId('ai-input-edit-next'));
	expect(start).toHaveBeenCalledWith(queued);
	await user.click(screen.getByTestId('ai-input-remove-next'));
	expect(remove).toHaveBeenCalledWith(queued);
});

it('marks the message being edited and offers only Cancel on it', async () => {
	const cancel = jest.fn() as jest.MockedFunction<FollowUpEdit['cancel']>;
	const other = { ...queued, inputId: 'other' };
	const user = renderInputs(
		{ items: [queued, other] },
		{
			inputId: queued.inputId,
			text: 'Today',
			isSaving: false,
			setText: jest.fn(),
			save: jest.fn(),
			cancel,
		},
	);
	expect(screen.getByTestId('ai-thread-inputs')).toHaveTextContent(
		/^EditingCompare with yesterdayCancelCompare with yesterday$/,
	);
	expect(screen.queryByTestId('ai-input-edit-next')).toBeNull();
	expect(screen.queryByTestId('ai-input-remove-next')).toBeNull();
	expect(screen.getByTestId('ai-input-edit-other')).toHaveAttribute(
		'aria-disabled',
		'true',
	);
	await user.click(screen.getByTestId('ai-input-cancel-next'));
	expect(cancel).toHaveBeenCalledTimes(1);
});

it.each([
	[3, null],
	[4, '+1'],
	[7, '+4'],
])('counts the messages the closed stack hides: %i waiting', (total, label) => {
	renderInputs({
		items: Array.from({ length: total }, (_, index) => ({
			...queued,
			inputId: `next-${index}`,
		})),
	});
	expect(screen.queryByTestId('ai-inputs-more')?.textContent ?? null).toBe(
		label,
	);
});

it('shows only unsent text once the reply ends', async () => {
	const received: ThreadInputDTO = {
		...queued,
		inputId: 'received',
		mode: InputModeDTO.steer,
		status: InputStatusDTO.accepted,
	};
	const missed: ThreadInputDTO = {
		...received,
		inputId: 'late',
		status: InputStatusDTO.ignored,
		content: 'Only look at errors',
		mentions: [
			{
				kind: 'dashboard',
				resourceId: 'checkouts',
				resourceName: 'Checkout rates',
			},
			{ kind: 'service', resourceId: 'payments', resourceName: '  ' },
		],
	};
	const user = renderInputs({ items: [received, missed] });
	const inputs = screen.getByTestId('ai-thread-inputs');
	expect(inputs).toHaveTextContent(/Ignored.*Only look at errors/);
	const [dashboard, service] = within(inputs).getAllByTestId('ai-context-pill');
	expect(dashboard).toHaveAttribute('title', 'Dashboard: Checkout rates');
	expect(service).toHaveAttribute('title', 'Service: payments');
	expect(inputs).not.toHaveTextContent(received.content);
	expect(screen.queryByTestId('ai-input-remove-received')).toBeNull();
	await user.click(screen.getByTestId('ai-input-send-late'));
	expect(send).toHaveBeenCalledWith(missed);
});
