import {
	ApprovalActionTypeDTO,
	type CreateThreadInputV2DTO,
	InputModeDTO,
	InputStatusDTO,
	type ThreadInputDTO,
} from '@signozhq/noz-client';
import { AI_API_PATH, setAIBackendUrl } from 'api/AIAPIInstance';
import { STREAM_STOPPING } from 'container/AIAssistant/constants';
import { clearDrafts } from 'container/AIAssistant/store/useAIAssistantDraftsStore';
import { useAIAssistantStore } from 'container/AIAssistant/store/useAIAssistantStore';
import type { ConversationStreamState } from 'container/AIAssistant/types';
import { rest, server } from 'mocks-server/server';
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

const base = 'http://ai-assistant.test';
const inputsUrl = `${base}${AI_API_PATH}/threads/thread/inputs`;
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
	isCompacting: false,
};
const queued: ThreadInputDTO = {
	inputId: 'next',
	executionId: 'run',
	mode: InputModeDTO.queue,
	status: InputStatusDTO.queued,
	content: 'Compare with yesterday',
	revision: 1,
};

type Store = ReturnType<typeof useAIAssistantStore.getState>;
const sendMessage = jest.fn() as jest.MockedFunction<Store['sendMessage']>;
const cancelStream = jest.fn() as jest.MockedFunction<Store['cancelStream']>;

/** Serves the thread's inputs and returns the messages the composer saved. */
function serveInputs({
	items = [],
	activeExecutionId = 'run',
	reading,
	saving,
}: {
	items?: ThreadInputDTO[];
	activeExecutionId?: string | null;
	reading?: Promise<void>;
	saving?: Promise<void>;
} = {}): CreateThreadInputV2DTO[] {
	const requests: CreateThreadInputV2DTO[] = [];
	server.use(
		rest.get(inputsUrl, async (_, res, ctx) => {
			await reading;
			return res(ctx.json({ items, activeExecutionId }));
		}),
		rest.post<CreateThreadInputV2DTO>(inputsUrl, async (req, res, ctx) => {
			requests.push(req.body);
			await saving;
			return res(ctx.json({ ...queued, inputId: req.body.inputId }));
		}),
	);
	return requests;
}

function renderComposer(): ReturnType<typeof userEvent.setup> {
	render(<ConversationView conversationId="chat" />);
	return userEvent.setup(NO_DELAY_USER_EVENT);
}

beforeAll(() => setAIBackendUrl(base));
afterAll(() => setAIBackendUrl(null));
beforeEach(() => {
	jest.clearAllMocks();
	clearDrafts();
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
	it('queues only once the server confirms the running reply', async () => {
		const { held, release } = holdResponse();
		const requests = serveInputs({ items: [queued], reading: held });
		const user = renderComposer();
		const draft = screen.getByTestId('ai-chat-input-textarea');
		await user.type(draft, 'Later{Enter}');
		expect(draft).toHaveValue('Later');
		expect(requests).toStrictEqual([]);
		await user.click(screen.getByTestId('ai-chat-input-stop'));
		const queue = await screen.findByTestId('ai-chat-input-queue');
		expect(queue).toHaveAttribute('aria-disabled', 'true');
		await user.keyboard('{Escape}');

		release();
		await screen.findByTestId('ai-thread-inputs');
		await user.type(draft, '{Enter}');
		await waitFor(() => expect(requests).toHaveLength(1));
		expect(requests[0]).toMatchObject({
			executionId: 'run',
			mode: InputModeDTO.queue,
			content: 'Later',
		});
		await waitFor(() => expect(draft).toHaveValue(''));
		expect(sendMessage).not.toHaveBeenCalled();
	});

	it('holds a message on an idle chat until it knows what waits', async () => {
		useAIAssistantStore.setState({ streams: {} });
		const { held, release } = holdResponse();
		const requests = serveInputs({
			items: [{ ...queued, status: InputStatusDTO.held }],
			activeExecutionId: null,
			reading: held,
		});
		const user = renderComposer();
		const draft = screen.getByTestId('ai-chat-input-textarea');

		await user.type(draft, 'Later{Enter}');
		expect(draft).toHaveValue('Later');

		release();
		await screen.findByTestId('ai-thread-inputs');
		await user.type(draft, '{Enter}');
		await waitFor(() => expect(requests).toHaveLength(1));
		expect(sendMessage).not.toHaveBeenCalled();
	});

	it('blocks another message while one is being saved', async () => {
		const { held, release } = holdResponse();
		const requests = serveInputs({ items: [queued], saving: held });
		const user = renderComposer();
		const draft = screen.getByTestId('ai-chat-input-textarea');
		await user.type(draft, 'First');
		await screen.findByTestId('ai-thread-inputs');
		await user.type(draft, '{Enter}');
		await waitFor(() => expect(requests).toHaveLength(1));
		await user.clear(draft);
		await user.type(draft, 'Second{Enter}');
		expect(draft).toHaveValue('Second');
		expect(requests).toHaveLength(1);
		await user.click(screen.getByTestId('ai-chat-input-stop'));
		const queue = await screen.findByTestId('ai-chat-input-queue');
		expect(queue).toHaveAttribute('aria-disabled', 'true');
		await act(async () => {
			release();
			await held;
		});
		expect(draft).toHaveValue('Second');
	});

	it('queues a message typed after a stop instead of sending it past the waiting one', async () => {
		useAIAssistantStore.setState({ streams: {} });
		const requests = serveInputs({
			items: [{ ...queued, status: InputStatusDTO.held }],
			activeExecutionId: null,
		});
		const user = renderComposer();
		await screen.findByTestId('ai-thread-inputs');
		const draft = screen.getByTestId('ai-chat-input-textarea');

		await user.type(draft, 'Then logs{Enter}');

		await waitFor(() =>
			expect(requests).toStrictEqual([
				expect.objectContaining({
					mode: InputModeDTO.queue,
					content: 'Then logs',
				}),
			]),
		);
		expect(sendMessage).not.toHaveBeenCalled();
	});

	it('edits a waiting message in the composer and then restores the draft', async () => {
		serveInputs({ items: [queued] });
		const patches: unknown[] = [];
		server.use(
			rest.patch(`${inputsUrl}/next`, (req, res, ctx) => {
				patches.push(req.body);
				return res(ctx.json({ ...queued, content: 'Today', revision: 2 }));
			}),
		);
		const user = renderComposer();
		const draft = screen.getByTestId('ai-chat-input-textarea');
		await user.type(draft, 'Unsent');
		await user.click(await screen.findByTestId('ai-input-edit-next'));
		expect(draft).toHaveValue(queued.content);
		expect(draft).toHaveFocus();

		await user.clear(draft);
		await user.type(draft, 'Today');
		await user.click(screen.getByTestId('ai-chat-input-save-edit'));

		await waitFor(() => expect(draft).toHaveValue('Unsent'));
		expect(patches).toStrictEqual([{ revision: 1, content: 'Today' }]);
	});

	it('does not save a message edited down to nothing', async () => {
		serveInputs({ items: [queued] });
		const patches: unknown[] = [];
		server.use(
			rest.patch(`${inputsUrl}/next`, (req, res, ctx) => {
				patches.push(req.body);
				return res(ctx.json(queued));
			}),
		);
		const user = renderComposer();
		await user.click(await screen.findByTestId('ai-input-edit-next'));
		const draft = screen.getByTestId('ai-chat-input-textarea');
		await user.clear(draft);
		await user.type(draft, '  {Enter}');

		expect(screen.getByTestId('ai-chat-input-save-edit')).toHaveAttribute(
			'aria-disabled',
			'true',
		);
		expect(draft).toHaveValue('  ');
		expect(patches).toStrictEqual([]);
	});

	it('ignores Escape while an edit is being saved', async () => {
		serveInputs({ items: [queued] });
		const { held, release } = holdResponse();
		server.use(
			rest.patch(`${inputsUrl}/next`, async (_, res, ctx) => {
				await held;
				return res(ctx.json(queued));
			}),
		);
		const user = renderComposer();
		const draft = screen.getByTestId('ai-chat-input-textarea');
		await user.click(await screen.findByTestId('ai-input-edit-next'));
		await user.type(draft, ' too{Enter}{Escape}');
		expect(draft).toHaveValue(`${queued.content} too`);

		release();
		await waitFor(() => expect(draft).toHaveValue(''));
	});

	it('leaves focus alone when Noz sends the message being edited', async () => {
		serveInputs({ items: [queued] });
		render(
			<>
				<input data-testid="page-field" />
				<ConversationView conversationId="chat" />
			</>,
		);
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		await user.click(await screen.findByTestId('ai-input-edit-next'));
		await user.click(screen.getByTestId('page-field'));

		serveInputs({ activeExecutionId: 'next-run' });
		act(() => {
			useAIAssistantStore.setState({
				streams: { chat: { ...stream, executionId: 'next-run' } },
			});
		});

		await waitFor(() =>
			expect(screen.queryByTestId('ai-chat-input-save-edit')).toBeNull(),
		);
		expect(screen.getByTestId('page-field')).toHaveFocus();
	});

	it('cancels an edit with Escape and keeps the draft', async () => {
		serveInputs({ items: [queued] });
		const user = renderComposer();
		const draft = screen.getByTestId('ai-chat-input-textarea');
		await user.type(draft, 'Unsent');
		await user.click(await screen.findByTestId('ai-input-edit-next'));
		await user.type(draft, ' too{Escape}');

		expect(draft).toHaveValue('Unsent');
		expect(screen.queryByTestId('ai-chat-input-save-edit')).toBeNull();
	});

	it('keeps the draft and only offers Interrupt for a running reply', async () => {
		useAIAssistantStore.setState({
			streams: { chat: { ...stream, executionId: undefined } },
		});
		serveInputs();
		const user = renderComposer();
		const draft = screen.getByTestId('ai-chat-input-textarea');
		await user.type(draft, 'Next{Enter}');
		expect(screen.queryByTestId('ai-chat-input-stop')).not.toBeInTheDocument();
		act(() => {
			useAIAssistantStore.setState({ streams: { chat: stream } });
		});
		await user.click(screen.getByTestId('ai-chat-input-stop'));
		await user.click(await screen.findByTestId('ai-chat-input-interrupt'));
		expect(cancelStream).toHaveBeenCalledWith('chat');
		act(() => {
			useAIAssistantStore.setState({
				streams: { chat: { ...stream, streamingStatus: STREAM_STOPPING } },
			});
		});
		expect(screen.queryByTestId('ai-chat-input-stop')).not.toBeInTheDocument();
		expect(draft).toHaveValue('Next');
		expect(sendMessage).not.toHaveBeenCalled();
	});

	it('keeps focus and accepts typing without sending across a queue handoff', async () => {
		const requests = serveInputs();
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
		expect(requests).toStrictEqual([]);
		act(() => {
			useAIAssistantStore.setState({
				streams: { chat: { ...stream, executionId: 'next' } },
				loadingThreadIds: [],
			});
		});
		expect(draft).toHaveValue('Check traces');
		expect(draft).toHaveFocus();
	});

	it.each<[string, Partial<ConversationStreamState>]>([
		[
			'answer',
			{
				pendingClarification: {
					clarificationId: 'scope',
					executionId: 'run',
					message: 'Which service?',
				},
			},
		],
		[
			'approval',
			{
				pendingApproval: {
					approvalId: 'request',
					executionId: 'run',
					actionType: ApprovalActionTypeDTO.modify,
					resourceType: 'dashboard',
					summary: 'Change alert threshold',
				},
			},
		],
	])(
		'blocks new turns until Noz receives the pending %s',
		async (_, pending) => {
			useAIAssistantStore.setState({
				streams: { chat: { ...stream, isStreaming: false, ...pending } },
			});
			serveInputs({ items: [{ ...queued, status: InputStatusDTO.held }] });
			const user = renderComposer();
			await screen.findByTestId('ai-thread-inputs');
			const draft = screen.getByTestId('ai-chat-input-textarea');
			await user.type(draft, 'Logs{Enter}');
			expect(screen.queryByTestId('ai-input-send-next')).not.toBeInTheDocument();
			expect(draft).toHaveValue('Logs');
			expect(sendMessage).not.toHaveBeenCalled();
		},
	);
});
