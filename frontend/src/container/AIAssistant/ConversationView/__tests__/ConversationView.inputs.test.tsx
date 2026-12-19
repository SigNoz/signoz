import type { MessageContext } from 'api/ai-assistant/chat';
import type { ThreadInput } from 'api/ai-assistant/threadInputs.types';
import MessageBubble from 'container/AIAssistant/components/MessageBubble';
import { useThreadInputs } from 'container/AIAssistant/hooks/useThreadInputs';
import { useAIAssistantStore } from 'container/AIAssistant/store/useAIAssistantStore';
import type { ConversationStreamState } from 'container/AIAssistant/types';
import { VariantContext } from 'container/AIAssistant/VariantContext';
import { holdResponse } from 'tests/holdResponse';
import {
	act,
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import ConversationView from '../ConversationView';

jest.mock('container/AIAssistant/hooks/useThreadInputs', () => ({
	useThreadInputs: jest.fn(),
}));

jest.mock('react-markdown', () => ({
	__esModule: true,
	default: ({ children }: { children: string }): string => `[${children}]`,
}));
jest.mock('remark-gfm', () => ({ __esModule: true, default: jest.fn() }));

jest.mock('container/AIAssistant/components/VirtualizedMessages', () => ({
	__esModule: true,
	default: (): null => null,
}));

const mockPageContext: MessageContext = {
	source: 'auto',
	type: 'dashboard',
	resourceId: 'checkout',
};
const initial = useAIAssistantStore.getState();
jest.mock('container/AIAssistant/getAutoContexts', () => ({
	getAutoContexts: () => [mockPageContext],
}));

const stream: ConversationStreamState = {
	isStreaming: true,
	executionId: 'run',
	streamingContent: 'Checking payments',
	streamingStatus: '',
	streamingEvents: [],
	streamingMessageId: null,
	streamingActions: null,
	pendingApproval: null,
	pendingClarification: null,
	startedAt: 1000,
};
const queued: ThreadInput = {
	inputId: 'next',
	executionId: 'run',
	mode: 'queue',
	status: 'queued',
	content: 'Compare with yesterday',
	revision: 1,
};

type Inputs = ReturnType<typeof useThreadInputs>;
type Store = ReturnType<typeof useAIAssistantStore.getState>;
const sendMessage = jest.fn() as jest.MockedFunction<Store['sendMessage']>;
const cancelStream = jest.fn() as jest.MockedFunction<Store['cancelStream']>;
const submit = jest.fn() as jest.MockedFunction<Inputs['submit']>;
const edit = jest.fn() as jest.MockedFunction<Inputs['edit']>;
const remove = jest.fn() as jest.MockedFunction<Inputs['remove']>;
const send = jest.fn() as jest.MockedFunction<Inputs['send']>;

function renderComposer(
	inputs: Partial<Inputs> = {},
	variant: 'panel' | 'page' | 'modal' = 'page',
): ReturnType<typeof userEvent.setup> {
	jest.mocked(useThreadInputs).mockReturnValue({
		items: [],
		canSubmit: true,
		canSteer: true,
		isSaving: false,
		error: null,
		submit,
		edit,
		remove,
		send,
		...inputs,
	});
	render(
		<VariantContext.Provider value={variant}>
			<ConversationView conversationId="chat" />
		</VariantContext.Provider>,
	);
	return userEvent.setup(NO_DELAY_USER_EVENT);
}

beforeEach(() => {
	jest.clearAllMocks();
	submit.mockResolvedValue(true);
	edit.mockResolvedValue(true);
	remove.mockResolvedValue(true);
	send.mockResolvedValue(true);
	useAIAssistantStore.setState({
		conversations: {
			chat: { id: 'chat', threadId: 'thread', messages: [], createdAt: 1 },
		},
		streams: { chat: stream },
		activeConversationId: 'chat',
		loadingThreadIds: [],
		cancelStream,
		sendMessage,
	});
});

afterEach(() => {
	useAIAssistantStore.setState(initial, true);
});

describe('Composer during a reply', () => {
	it('queues Enter with page context without stopping the reply', async () => {
		const user = renderComposer({}, 'panel');
		const draft = screen.getByTestId('ai-chat-input-textarea');
		await user.type(draft, 'Check logs');
		await user.click(screen.getByTestId('ai-chat-input-stop'));
		const steer = await screen.findByTestId('ai-chat-input-steer');
		expect(steer).toHaveAttribute('aria-disabled', 'true');
		await user.keyboard('{Escape}');
		expect(submit).not.toHaveBeenCalled();
		expect(draft).toHaveValue('Check logs');

		await user.click(draft);
		await user.keyboard('{Enter}');
		expect(submit).toHaveBeenCalledWith('queue', 'Check logs', [mockPageContext]);
		await waitFor(() => expect(draft).toHaveValue(''));
		expect(sendMessage).not.toHaveBeenCalled();
		expect(cancelStream).not.toHaveBeenCalled();
	});

	it('steers from the interrupt menu without stopping the reply', async () => {
		const user = renderComposer();
		const draft = screen.getByTestId('ai-chat-input-textarea');
		await user.type(draft, 'Use UTC');
		expect(screen.queryByTestId('ai-chat-input-steer')).not.toBeInTheDocument();
		await user.click(screen.getByTestId('ai-chat-input-stop'));
		await user.click(await screen.findByTestId('ai-chat-input-steer'));
		expect(submit).toHaveBeenCalledWith('steer', 'Use UTC', undefined);
		await waitFor(() => expect(draft).toHaveValue(''));
		expect(sendMessage).not.toHaveBeenCalled();
		expect(cancelStream).not.toHaveBeenCalled();
	});

	it('can interrupt with an empty draft while message actions are disabled', async () => {
		const user = renderComposer();
		await user.click(screen.getByTestId('ai-chat-input-stop'));
		expect(cancelStream).not.toHaveBeenCalled();
		const queue = await screen.findByTestId('ai-chat-input-queue');
		expect(queue).toHaveAttribute('aria-disabled', 'true');
		expect(screen.getByTestId('ai-chat-input-steer')).toHaveAttribute(
			'aria-disabled',
			'true',
		);
		await user.click(screen.getByTestId('ai-chat-input-interrupt'));
		expect(cancelStream).toHaveBeenCalledWith('chat');
		expect(submit).not.toHaveBeenCalled();
	});

	it('leaves a failed queue submission in the composer for retry', async () => {
		submit.mockResolvedValue(false);
		const user = renderComposer({ canSteer: false });
		const draft = screen.getByTestId('ai-chat-input-textarea');
		await user.type(draft, 'Next');
		await user.click(screen.getByTestId('ai-chat-input-stop'));
		const queue = await screen.findByTestId('ai-chat-input-queue');
		expect(screen.queryByTestId('ai-chat-input-steer')).not.toBeInTheDocument();
		await user.click(queue);
		expect(submit).toHaveBeenCalledWith('queue', 'Next', undefined);
		expect(draft).toHaveValue('Next');
		expect(cancelStream).not.toHaveBeenCalled();
	});

	it.each([{ canSubmit: false }, { isSaving: true }])(
		'keeps the draft editable but blocks submission while %p',
		async (state) => {
			const user = renderComposer(state);
			const draft = screen.getByTestId('ai-chat-input-textarea');
			await user.type(draft, 'Later{Enter}');
			expect(draft).toHaveValue('Later');
			expect(submit).not.toHaveBeenCalled();
			expect(sendMessage).not.toHaveBeenCalled();
		},
	);

	it('keeps newer text typed while a queue request is pending', async () => {
		const { held, release } = holdResponse();
		submit.mockReturnValueOnce(held.then(() => true));
		const user = renderComposer();
		const draft = screen.getByTestId('ai-chat-input-textarea');
		await user.type(draft, 'Logs{Enter}');
		await user.clear(draft);
		await user.type(draft, 'Errors');
		await act(async () => {
			release();
			await held;
		});
		expect(submit).toHaveBeenCalledWith('queue', 'Logs', undefined);
		expect(draft).toHaveValue('Errors');
	});

	it('blocks new turns until Noz receives the pending answer', async () => {
		useAIAssistantStore.setState({
			streams: {
				chat: {
					...stream,
					isStreaming: false,
					pendingClarification: {
						clarificationId: 'scope',
						executionId: 'run',
						message: 'Which service?',
					},
				},
			},
		});
		const user = renderComposer({ items: [{ ...queued, status: 'held' }] });
		const draft = screen.getByTestId('ai-chat-input-textarea');
		await user.type(draft, 'Logs{Enter}');
		expect(screen.queryByTestId('ai-input-send-next')).not.toBeInTheDocument();
		expect(draft).toHaveValue('Logs');
		expect(sendMessage).not.toHaveBeenCalled();
	});
});

describe('Follow-ups', () => {
	it('shows steering as plain user text between saved reply blocks', () => {
		render(
			<MessageBubble
				message={{
					id: 'reply',
					role: 'assistant',
					content: 'Checking. Found one issue.',
					createdAt: 1,
					blocks: [
						{ type: 'text', content: 'Checking.' },
						{ type: 'steering', inputId: 'step', content: 'Only **checkout**' },
						{ type: 'text', content: 'Found one issue.' },
					],
				}}
			/>,
		);
		expect(screen.getByTestId('ai-message-reply')).toHaveTextContent(
			'[Checking.]Only **checkout**[Found one issue.]',
		);
	});

	it('keeps server order and only edits pending items', async () => {
		const sending: ThreadInput = {
			...queued,
			inputId: 'first',
			status: 'sending',
			content: 'Check logs',
		};
		const user = renderComposer({ items: [sending, queued] });
		expect(screen.getByTestId('ai-thread-inputs')).toHaveTextContent(
			/Sending.*Check logs.*Queued.*Compare with yesterday/,
		);
		expect(screen.queryByTestId('ai-input-edit-first')).not.toBeInTheDocument();
		expect(screen.queryByTestId('ai-input-remove-first')).not.toBeInTheDocument();
		await user.click(screen.getByTestId('ai-input-edit-next'));
		const field = screen.getByTestId('ai-input-editor-next-field');
		await user.clear(field);
		await user.type(field, 'Today{Enter}');
		expect(edit).toHaveBeenCalledWith(queued, 'Today');
	});

	it('keeps failed edits separate from the composer draft', async () => {
		edit.mockResolvedValue(false);
		const user = renderComposer({ items: [queued], error: 'Try again' });
		const draft = screen.getByTestId('ai-chat-input-textarea');
		await user.type(draft, 'Unsaved');
		await user.click(screen.getByTestId('ai-input-edit-next'));
		const field = screen.getByTestId('ai-input-editor-next-field');
		await user.clear(field);
		await user.type(field, 'Today{Enter}');
		expect(screen.getByTestId('ai-input-error')).toHaveTextContent('Try again');
		expect(field).toHaveValue('Today');
		await user.keyboard('{Escape}');
		await user.click(screen.getByTestId('ai-input-remove-next'));
		expect(remove).toHaveBeenCalledWith(queued);
		expect(draft).toHaveValue('Unsaved');
	});

	it('keeps only unsent text above the idle composer', async () => {
		useAIAssistantStore.setState({ streams: {} });
		const received: ThreadInput = {
			...queued,
			inputId: 'received',
			mode: 'steer',
			status: 'accepted',
		};
		const missed: ThreadInput = {
			...received,
			inputId: 'late',
			status: 'ignored',
			content: 'Only look at errors',
		};
		const user = renderComposer({ items: [received, missed] }, 'modal');
		const inputs = screen.getByTestId('ai-thread-inputs');
		expect(inputs).toHaveTextContent('IgnoredOnly look at errors');
		expect(inputs).not.toHaveTextContent(received.content);
		expect(screen.queryByTestId('ai-input-remove-received')).toBeNull();
		await user.click(screen.getByTestId('ai-input-send-late'));
		expect(send).toHaveBeenCalledWith(missed);
	});
});
