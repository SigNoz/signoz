import { holdResponse } from 'tests/holdResponse';
import {
	act,
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import { useAIAssistantStore } from '../../../../store/useAIAssistantStore';
import type { ConversationStreamState } from '../../../../types';
import { MessageContext } from '../../../MessageContext';
import InteractiveQuestion from '../InteractiveQuestion';

type Store = ReturnType<typeof useAIAssistantStore.getState>;
type QueueFollowUp = Parameters<Store['connectComposer']>[1];

const initial = useAIAssistantStore.getState();

const stream: ConversationStreamState = {
	isStreaming: true,
	executionId: 'run',
	streamingContent: '',
	streamingStatus: '',
	streamingEvents: [],
	streamingMessageId: null,
	streamingActions: null,
	pendingApproval: null,
	pendingClarification: null,
	startedAt: 1000,
	isCompacting: false,
};

afterEach(() => {
	useAIAssistantStore.setState(initial, true);
});

it('sends the same radio option again after the first save fails', async () => {
	const queue = jest.fn() as jest.MockedFunction<QueueFollowUp>;
	const save = holdResponse();
	queue
		.mockReturnValueOnce(save.held.then(() => false))
		.mockResolvedValueOnce(true);
	useAIAssistantStore.setState({
		activeConversationId: 'chat',
		streams: { chat: stream },
		queueFollowUps: { chat: queue },
	});
	const user = userEvent.setup(NO_DELAY_USER_EVENT);
	render(
		<MessageContext.Provider value={{ messageId: 'reply' }}>
			<InteractiveQuestion data={{ options: ['Checkout', 'Payments'] }} />
		</MessageContext.Provider>,
	);

	const option = screen.getByTestId('ai-question-options-item-Checkout');
	await user.click(option);
	expect(option).toHaveAttribute('aria-checked', 'true');
	await act(async () => {
		save.release();
		await save.held;
	});
	expect(option).toHaveAttribute('aria-checked', 'false');
	expect(useAIAssistantStore.getState().answeredBlocks).toStrictEqual({});

	await user.click(option);
	expect(queue).toHaveBeenCalledTimes(2);
	expect(queue).toHaveBeenLastCalledWith('Checkout');
	expect(useAIAssistantStore.getState().answeredBlocks).toStrictEqual({
		reply: 'Checkout',
	});
});
