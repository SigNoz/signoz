import type { ManualReferenceDTO } from '@signozhq/noz-client';
import type { ThreadInput } from 'api/ai-assistant/threadInputs.types';
import type { DashboardtypesListedDashboardForUserV2DTO } from 'api/generated/services/sigNoz.schemas';
import MessageBubble from 'container/AIAssistant/components/MessageBubble';
import { useThreadInputs } from 'container/AIAssistant/hooks/useThreadInputs';
import { useAIAssistantStore } from 'container/AIAssistant/store/useAIAssistantStore';
import type { ConversationStreamState } from 'container/AIAssistant/types';
import { VariantContext } from 'container/AIAssistant/VariantContext';
import { rest, server } from 'mocks-server/server';
import { holdResponse } from 'tests/holdResponse';
import {
	act,
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
	within,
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

const initial = useAIAssistantStore.getState();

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
	it('queues Enter without stopping the reply', async () => {
		const user = renderComposer({}, 'panel');
		const draft = screen.getByTestId('ai-chat-input-textarea');
		await user.type(draft, 'Check logs');
		await user.click(screen.getByTestId('ai-chat-input-stop'));
		const steer = await screen.findByTestId('ai-chat-input-steer');
		expect(steer).not.toHaveAttribute('aria-disabled', 'true');
		await user.keyboard('{Escape}');
		expect(submit).not.toHaveBeenCalled();
		expect(draft).toHaveValue('Check logs');

		await user.click(draft);
		await user.keyboard('{Enter}');
		expect(submit).toHaveBeenCalledWith('queue', 'Check logs', undefined);
		await waitFor(() => expect(draft).toHaveValue(''));
		expect(sendMessage).not.toHaveBeenCalled();
		expect(cancelStream).not.toHaveBeenCalled();
	});

	it('steers with text only from the modal', async () => {
		const user = renderComposer({}, 'modal');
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

	it('steers with the selected dashboard and keeps it if the save fails', async () => {
		const dashboard: Pick<
			DashboardtypesListedDashboardForUserV2DTO,
			'id' | 'spec'
		> = {
			id: 'payments',
			spec: { display: { name: 'Payments' } },
		};
		server.use(
			rest.get('http://localhost/api/v2/users/me/dashboards', (_, res, ctx) =>
				res(ctx.json({ status: 'success', data: { dashboards: [dashboard] } })),
			),
		);
		submit.mockResolvedValueOnce(false);
		const user = renderComposer({}, 'panel');
		const draft = screen.getByTestId('ai-chat-input-textarea');
		await user.type(draft, 'Compare');
		await user.click(screen.getByTestId('ai-chat-input-add-context'));
		await user.click(
			await screen.findByTestId('ai-context-option-Dashboards-payments'),
		);
		await user.keyboard('{Escape}');
		await user.click(screen.getByTestId('ai-chat-input-stop'));
		await user.click(await screen.findByTestId('ai-chat-input-steer'));

		const selected: ManualReferenceDTO = {
			kind: 'dashboard',
			resourceId: 'payments',
			resourceName: 'Payments',
		};
		expect(submit).toHaveBeenCalledWith('steer', 'Compare', [selected]);
		expect(draft).toHaveValue('Compare');
		await user.click(draft);
		await user.keyboard('{Enter}');
		expect(submit).toHaveBeenLastCalledWith('queue', 'Compare', [selected]);
		await waitFor(() => expect(draft).toHaveValue(''));
		expect(screen.queryByTitle('Dashboard: Payments')).not.toBeInTheDocument();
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
		const user = renderComposer();
		const draft = screen.getByTestId('ai-chat-input-textarea');
		await user.type(draft, 'Next');
		await user.click(screen.getByTestId('ai-chat-input-stop'));
		await user.click(await screen.findByTestId('ai-chat-input-queue'));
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

	it('keeps the draft and only offers Interrupt for a running reply', async () => {
		useAIAssistantStore.setState({
			streams: { chat: { ...stream, executionId: undefined } },
		});
		const user = renderComposer({ canSubmit: false });
		const draft = screen.getByTestId('ai-chat-input-textarea');
		await user.type(draft, 'Next{Enter}');
		expect(screen.queryByTestId('ai-chat-input-stop')).not.toBeInTheDocument();
		act(() => {
			useAIAssistantStore.setState({ streams: { chat: stream } });
		});
		expect(screen.getByTestId('ai-chat-input-stop')).toBeEnabled();
		act(() => {
			useAIAssistantStore.setState({
				streams: { chat: { ...stream, streamingStatus: 'stopping' } },
			});
		});
		expect(screen.queryByTestId('ai-chat-input-stop')).not.toBeInTheDocument();
		expect(draft).toHaveValue('Next');
		expect(sendMessage).not.toHaveBeenCalled();
	});

	it('keeps focus and accepts typing without sending across a queue handoff', async () => {
		useAIAssistantStore.setState({
			conversations: {
				chat: {
					id: 'chat',
					threadId: 'thread',
					messages: [
						{ id: 'ask', role: 'user', content: 'Check logs', createdAt: 1 },
					],
					createdAt: 1,
				},
			},
		});
		const user = renderComposer();
		const draft = screen.getByTestId('ai-chat-input-textarea');
		await user.type(draft, 'Check ');
		act(() => {
			useAIAssistantStore.setState({ streams: {}, loadingThreadIds: ['chat'] });
		});
		expect(draft).toBeEnabled();
		expect(draft).toHaveFocus();
		await user.keyboard('traces{Enter}');
		expect(sendMessage).not.toHaveBeenCalled();
		expect(submit).not.toHaveBeenCalled();
		act(() => {
			useAIAssistantStore.setState({
				streams: { chat: { ...stream, executionId: 'next' } },
				loadingThreadIds: [],
			});
		});
		expect(draft).toHaveValue('Check traces');
		expect(draft).toHaveFocus();
	});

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
		const items = [queued];
		const user = renderComposer({ items, error: 'Try again' });
		const draft = screen.getByTestId('ai-chat-input-textarea');
		await user.type(draft, 'Unsaved');
		await user.click(screen.getByTestId('ai-input-edit-next'));
		const field = screen.getByTestId('ai-input-editor-next-field');
		await user.clear(field);
		await user.type(field, 'Today{Enter}');
		expect(screen.getByTestId('ai-input-error')).toHaveTextContent('Try again');
		expect(field).toHaveValue('Today');
		const latest = { ...queued, revision: 2, content: 'Edited elsewhere' };
		items[0] = latest;
		await act(() => useAIAssistantStore.setState({ streams: {} }));
		expect(screen.getByTestId('ai-thread-inputs')).toHaveTextContent(
			latest.content,
		);
		await user.keyboard('{Enter}');
		expect(edit).toHaveBeenLastCalledWith(latest, 'Today');
		await user.keyboard('{Escape}');
		await user.click(screen.getByTestId('ai-input-remove-next'));
		expect(remove).toHaveBeenCalledWith(latest);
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
			mentions: [
				{
					kind: 'dashboard',
					resourceId: 'checkouts',
					resourceName: 'Checkout rates',
				},
				{ kind: 'service', resourceId: 'payments', resourceName: '  ' },
			],
		};
		const user = renderComposer({ items: [received, missed] }, 'modal');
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
});
