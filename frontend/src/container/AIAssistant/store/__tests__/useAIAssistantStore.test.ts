import {
	ApprovalActionTypeDTO,
	CompactionStatusDTO,
	ErrorCodeDTO,
	ExecutionStateDTO,
	InputModeDTO,
	InputStatusDTO,
	type ManualReferenceDTO,
	MessageActionKindDTO,
	type MessageContextV2DTO,
	MessageRoleDTO,
	type MessageTimeContextDTO,
	RetryActionDTO,
} from '@signozhq/noz-client';
import type {
	SSEEvent,
	ThreadDetailResponse,
	ThreadSummary,
} from 'api/ai-assistant/chat';
import { holdResponse } from 'tests/holdResponse';
import { waitFor } from 'tests/test-utils';

import {
	clearDrafts,
	selectDraft,
	updateDraft,
	useAIAssistantDraftsStore,
} from '../useAIAssistantDraftsStore';
import {
	openNewAIAssistantChat,
	useAIAssistantStore,
} from '../useAIAssistantStore';
import type { Message } from '../../types';

// The store talks to the chat API only through these named exports. Mock the
// whole module so we can drive the SSE stream + REST calls deterministically.
jest.mock('api/ai-assistant/chat', () => ({
	__esModule: true,
	createThread: jest.fn(),
	sendMessage: jest.fn(),
	streamEvents: jest.fn(),
	approveExecution: jest.fn(),
	clarifyExecution: jest.fn(),
	rejectExecution: jest.fn(),
	cancelExecution: jest.fn(),
	listThreads: jest.fn(),
	getThreadDetail: jest.fn(),
	updateThread: jest.fn(),
}));

// eslint-disable-next-line @typescript-eslint/no-var-requires, global-require
const chat = jest.requireMock('api/ai-assistant/chat') as Record<
	string,
	jest.Mock
>;

const TIME: MessageTimeContextDTO = {
	capturedAtMs: 1795948200000,
	timeZone: 'Asia/Kolkata',
};

// Builds a single-use async stream from a fixed list of SSE events.
async function* eventStream(events: SSEEvent[]): AsyncGenerator<SSEEvent> {
	for (const event of events) {
		yield event;
	}
}

function errorEvent(
	executionId: string,
	code: ErrorCodeDTO,
	retryAction: RetryActionDTO,
): SSEEvent {
	return {
		type: 'error',
		executionId,
		error: { code, message: 'backend message' },
		retryAction,
	};
}

const correction = {
	type: 'steering',
	inputId: 'guide',
	content: 'Check only checkout.',
};

function acceptedCorrection(
	executionId: string,
): Extract<SSEEvent, { type: 'input_status' }> {
	return {
		type: 'input_status',
		eventId: 2,
		executionId,
		input: {
			executionId,
			inputId: correction.inputId,
			mode: InputModeDTO.steer,
			status: InputStatusDTO.accepted,
			content: correction.content,
			revision: 3,
		},
	};
}

function lastMessage(conversationId: string): Message {
	const conv = useAIAssistantStore.getState().conversations[conversationId];
	return conv.messages[conv.messages.length - 1];
}

function textEvent(
	messageId: string,
	delta: string,
	done = false,
): Extract<SSEEvent, { type: 'message' }> {
	return { type: 'message', executionId: 'exec-1', messageId, delta, done };
}

const DONE: SSEEvent = {
	type: 'done',
	executionId: 'exec-1',
	tokenInput: 1200,
	tokenOutput: 400,
	latencyMs: 3000,
};

interface LiveStream {
	events: AsyncGenerator<SSEEvent>;
	/** Delivers events and resolves once the reader has handled them and asks for more. */
	push: (...events: SSEEvent[]) => Promise<void>;
	/** Delivers events without waiting, as a reader that was stopped never asks for more. */
	pushLate: (...events: SSEEvent[]) => void;
	close: () => Promise<void>;
}

// An SSE stream that stays open until the test closes it.
function liveStream(): LiveStream {
	let deliver: (batch: SSEEvent[] | null) => void = () => {};
	let idle = holdResponse();
	async function* events(): AsyncGenerator<SSEEvent> {
		for (;;) {
			// eslint-disable-next-line no-await-in-loop
			const batch = await new Promise<SSEEvent[] | null>((resolve) => {
				deliver = resolve;
				idle.release();
			});
			if (!batch) {
				return;
			}
			yield* batch;
		}
	}
	const send = async (batch: SSEEvent[] | null): Promise<void> => {
		await idle.held;
		idle = holdResponse();
		deliver(batch);
	};
	return {
		events: events(),
		push: async (...batch): Promise<void> => {
			await send(batch);
			await idle.held;
		},
		pushLate: (...batch): void => {
			void send(batch);
		},
		close: () => send(null),
	};
}

function setVisibility(state: DocumentVisibilityState): void {
	jest.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
	document.dispatchEvent(new Event('visibilitychange'));
}

describe('useAIAssistantStore — streaming error handling', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		useAIAssistantStore.setState((s) => {
			s.conversations = {};
			s.streams = {};
			s.activeConversationId = null;
		});
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	it('commits a manually-retryable error bubble with friendly copy and metadata', async () => {
		chat.createThread.mockResolvedValue('thread-1');
		chat.sendMessage.mockResolvedValue('exec-1');
		chat.streamEvents.mockReturnValueOnce(
			eventStream([
				errorEvent('exec-1', ErrorCodeDTO.thread_busy, RetryActionDTO.manual),
			]),
		);

		useAIAssistantStore.getState().startNewConversation();
		await useAIAssistantStore
			.getState()
			.sendMessage('hello', { timeContext: TIME });

		const conv = useAIAssistantStore.getState().conversations['thread-1'];
		expect(conv.messages).toHaveLength(2);
		expect(conv.messages[0]).toMatchObject({ role: 'user', content: 'hello' });
		expect(conv.messages[1]).toMatchObject({
			role: 'assistant',
			isError: true,
			errorCode: ErrorCodeDTO.thread_busy,
			retryAction: RetryActionDTO.manual,
		});
		// Code-specific FE copy, not the raw backend message.
		expect(conv.messages[1].content).toContain(
			'still finishing a previous response',
		);
	});

	it('rejoins a dropped reply on retry without repeating the question or correction', async () => {
		chat.createThread.mockResolvedValue('thread-1');
		chat.sendMessage.mockResolvedValue('exec-1');
		chat.streamEvents.mockReturnValueOnce(
			(async function* disconnect(): AsyncGenerator<SSEEvent> {
				yield acceptedCorrection('exec-1');
				throw new TypeError('Connection closed');
			})(),
		);

		useAIAssistantStore.getState().startNewConversation();
		await useAIAssistantStore
			.getState()
			.sendMessage('hello', { timeContext: TIME });

		// A busy thread reconnects the retry to the same execution and replays the receipt.
		chat.streamEvents.mockReturnValueOnce(
			eventStream([
				acceptedCorrection('exec-1'),
				{
					type: 'message',
					executionId: 'exec-1',
					messageId: 'm1',
					delta: 'Hi there',
					done: true,
				},
			]),
		);

		await useAIAssistantStore.getState().retryAssistantMessage('thread-1');

		const conv = useAIAssistantStore.getState().conversations['thread-1'];
		// Error bubble replaced by the assistant reply; the user message stays.
		expect(conv.messages).toHaveLength(2);
		expect(conv.messages[0]).toMatchObject({ role: 'user', content: 'hello' });
		expect(conv.messages[1]).toMatchObject({
			role: 'assistant',
			content: 'Hi there',
			blocks: [correction, { type: 'text', content: 'Hi there' }],
		});
		expect(conv.messages[1].isError).toBeUndefined();
		// Thread already existed on retry; the user message was never re-sent as new.
		expect(chat.createThread).toHaveBeenCalledTimes(1);
		expect(chat.sendMessage).toHaveBeenCalledTimes(2);
		expect(chat.sendMessage.mock.calls[1]).toStrictEqual([
			'thread-1',
			{ content: 'hello', timeContext: TIME },
			{ canReconnect: true },
		]);
	});

	it('silently retries auto-flagged errors, then downgrades to manual once spent', async () => {
		jest.useFakeTimers();
		chat.createThread.mockResolvedValue('thread-2');
		chat.sendMessage.mockResolvedValue('exec');
		// Always auto-retryable: 1 initial attempt + MAX_AUTO_RETRIES (2) = 3 sends.
		chat.streamEvents.mockImplementation(() =>
			eventStream([
				errorEvent('exec', ErrorCodeDTO.internal_error, RetryActionDTO.auto),
			]),
		);

		useAIAssistantStore.getState().startNewConversation();
		const sending = useAIAssistantStore
			.getState()
			.sendMessage('hi', { timeContext: TIME });
		await jest.runAllTimersAsync();
		await sending;

		expect(chat.sendMessage).toHaveBeenCalledTimes(3);
		expect(lastMessage('thread-2')).toMatchObject({
			isError: true,
			errorCode: ErrorCodeDTO.internal_error,
			// Auto budget exhausted → presented as manual so a Retry button shows.
			retryAction: RetryActionDTO.manual,
		});
	});

	it('marks rate-limit errors and offers no retry', async () => {
		chat.createThread.mockResolvedValue('thread-3');
		chat.sendMessage.mockResolvedValue('exec');
		chat.streamEvents.mockReturnValueOnce(
			eventStream([
				errorEvent('exec', ErrorCodeDTO.hourly_message_limit, RetryActionDTO.none),
			]),
		);

		useAIAssistantStore.getState().startNewConversation();
		await useAIAssistantStore.getState().sendMessage('hi', { timeContext: TIME });

		expect(lastMessage('thread-3')).toMatchObject({
			isError: true,
			isRateLimitError: true,
			retryAction: RetryActionDTO.none,
		});

		// No retry thunk registered for a non-retryable error — retry is a no-op.
		const before =
			useAIAssistantStore.getState().conversations['thread-3'].messages.length;
		await useAIAssistantStore.getState().retryAssistantMessage('thread-3');
		expect(
			useAIAssistantStore.getState().conversations['thread-3'].messages,
		).toHaveLength(before);
	});

	it('recovers silently when an auto-flagged error succeeds on retry', async () => {
		jest.useFakeTimers();
		chat.createThread.mockResolvedValue('thread-4');
		chat.sendMessage.mockResolvedValueOnce('exec').mockResolvedValueOnce('retry');
		chat.streamEvents
			.mockReturnValueOnce(
				eventStream([
					acceptedCorrection('exec'),
					errorEvent('exec', ErrorCodeDTO.internal_error, RetryActionDTO.auto),
				]),
			)
			.mockReturnValueOnce(
				eventStream([
					{
						type: 'message',
						executionId: 'retry',
						messageId: 'm1',
						delta: 'Recovered',
						done: true,
					},
				]),
			);

		useAIAssistantStore.getState().startNewConversation();
		const sending = useAIAssistantStore
			.getState()
			.sendMessage('hi', { timeContext: TIME });
		await jest.runAllTimersAsync();
		await sending;

		// 1 initial attempt + 1 silent auto retry, then success — no error bubble.
		expect(chat.sendMessage).toHaveBeenCalledTimes(2);
		const conv = useAIAssistantStore.getState().conversations['thread-4'];
		expect(conv.messages).toMatchObject([
			{ role: 'user', content: 'hi' },
			{ blocks: [correction] },
			{ role: 'assistant', content: 'Recovered' },
		]);
		expect(conv.messages.some((m) => m.isError)).toBe(false);
	});

	it('replays the originating action on retry for a non-send error (approve)', async () => {
		chat.approveExecution.mockResolvedValue('exec-a');
		chat.streamEvents.mockReturnValueOnce(
			eventStream([
				errorEvent('exec-a', ErrorCodeDTO.thread_busy, RetryActionDTO.manual),
			]),
		);

		const convId = useAIAssistantStore.getState().startNewConversation();
		await useAIAssistantStore.getState().approveAction(convId, 'approval-1');

		expect(lastMessage(convId)).toMatchObject({
			isError: true,
			retryAction: RetryActionDTO.manual,
		});
		expect(chat.approveExecution).toHaveBeenCalledTimes(1);

		// Retry replays the approval (not a send) and succeeds this time.
		chat.streamEvents.mockReturnValueOnce(
			eventStream([
				{
					type: 'message',
					executionId: 'exec-a',
					messageId: 'm1',
					delta: 'Approved',
					done: true,
				},
			]),
		);
		await useAIAssistantStore.getState().retryAssistantMessage(convId);

		const conv = useAIAssistantStore.getState().conversations[convId];
		expect(conv.messages).toHaveLength(1);
		expect(conv.messages[0]).toMatchObject({
			role: 'assistant',
			content: 'Approved',
		});
		expect(conv.messages[0].isError).toBeUndefined();
		expect(chat.approveExecution).toHaveBeenCalledTimes(2);
		expect(chat.sendMessage).not.toHaveBeenCalled();
	});
});

describe('useAIAssistantStore — resumed replies', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		useAIAssistantStore.setState((s) => {
			s.conversations = {};
			s.streams = {};
			s.activeConversationId = null;
		});
	});

	afterEach(() => {
		jest.restoreAllMocks();
	});

	it.each([
		[
			'approveAction',
			(id: string): Promise<void> =>
				useAIAssistantStore.getState().approveAction(id, 'approval-1'),
		],
		[
			'submitClarification',
			(id: string): Promise<void> =>
				useAIAssistantStore.getState().submitClarification(id, 'clar-1', {}),
		],
	])('%s stamps startedAt on a stream loaded without one', (_, resume) => {
		chat.approveExecution.mockReturnValue(new Promise(() => {}));
		chat.clarifyExecution.mockReturnValue(new Promise(() => {}));
		useAIAssistantStore.setState((s) => {
			s.streams['conv-1'] = {
				isStreaming: false,
				streamingContent: '',
				streamingStatus: 'awaiting_approval',
				streamingEvents: [],
				streamingMessageId: null,
				streamingActions: null,
				pendingApproval: null,
				pendingClarification: null,
				startedAt: null,
				isCompacting: false,
			};
		});

		jest.spyOn(Date, 'now').mockReturnValue(5000);

		void resume('conv-1');

		expect(useAIAssistantStore.getState().streams['conv-1'].startedAt).toBe(5000);
	});
});

describe('useAIAssistantStore — streamed text', () => {
	const WORDS = Array.from({ length: 300 }, (_, i) => `w${i}`).join(' ');
	const REPLY = `## Checkout latency\n\n${WORDS}\n\n- p99 **1.2 s**\n- errors  0.4%\n\n\`\`\`sql\nSELECT  count()\n  FROM traces\n\`\`\`\n`;

	beforeEach(() => {
		jest.clearAllMocks();
		useAIAssistantStore.setState((s) => {
			s.conversations = {};
			s.streams = {};
			s.activeConversationId = null;
		});
		chat.createThread.mockResolvedValue('thread-1');
		chat.sendMessage.mockResolvedValue('exec-1');
		chat.cancelExecution.mockResolvedValue(undefined);
	});

	afterEach(() => {
		jest.useRealTimers();
		jest.restoreAllMocks();
	});

	function startReply(stream: AsyncGenerator<SSEEvent>): Promise<void> {
		chat.streamEvents.mockReturnValueOnce(stream);
		useAIAssistantStore.getState().startNewConversation();
		return useAIAssistantStore
			.getState()
			.sendMessage('Why is checkout slow?', { timeContext: TIME });
	}

	/** Stops a question before Noz confirms it, so there is no execution to wait for. */
	async function stopBeforeStart(): Promise<void> {
		const post = holdResponse();
		chat.sendMessage.mockReturnValueOnce(post.held.then(() => 'exec-1'));
		const store = useAIAssistantStore.getState();
		store.startNewConversation();
		const first = store.sendMessage('Why is checkout slow?', {
			timeContext: TIME,
		});
		await waitFor(() => expect(chat.sendMessage).toHaveBeenCalledTimes(1));
		store.cancelStream('thread-1');
		post.release();
		await first;
	}

	function streamText(): string | undefined {
		return useAIAssistantStore.getState().streams['thread-1']?.streamingContent;
	}

	it.each([
		['one burst', [REPLY]],
		['small deltas', REPLY.match(/[\s\S]{1,3}/g) ?? []],
	])(
		'commits text sent as %s exactly, without waiting on a timer or frame',
		async (_, deltas) => {
			jest.useFakeTimers();
			await startReply(
				eventStream([
					...deltas.map((delta) => textEvent('m1', delta)),
					textEvent('m1', '', true),
					DONE,
				]),
			);

			expect(lastMessage('thread-1')).toMatchObject({
				id: 'm1',
				content: REPLY,
				blocks: [{ type: 'text', content: REPLY }],
			});
			expect(jest.getTimerCount()).toBe(0);
		},
	);

	it('shows text, a tool, the message end and an approval in order, without waiting on a timer or frame', async () => {
		jest.useFakeTimers();
		const actions = [
			{ kind: MessageActionKindDTO.follow_up, label: 'Show slow traces' },
		];
		const approval: SSEEvent = {
			type: 'approval',
			executionId: 'exec-1',
			approvalId: 'approval-1',
			actionType: ApprovalActionTypeDTO.modify,
			resourceType: 'dashboard',
			summary: 'Add a p99 panel',
		};

		await startReply(
			eventStream([
				textEvent('m1', WORDS),
				{
					type: 'tool_call',
					executionId: 'exec-1',
					toolName: 'signoz_list_services',
					toolInput: {},
				},
				{
					type: 'tool_result',
					executionId: 'exec-1',
					toolName: 'signoz_list_services',
					result: { services: 3 },
				},
				textEvent('m1', '\n\nAdding a panel.'),
				{ ...textEvent('m1', '', true), actions },
				approval,
			]),
		);

		const stream = useAIAssistantStore.getState().streams['thread-1'];
		expect(stream.streamingEvents).toStrictEqual([
			{ kind: 'text', content: WORDS },
			{
				kind: 'tool',
				toolCall: {
					toolName: 'signoz_list_services',
					input: {},
					result: { services: 3 },
					done: true,
					displayText: undefined,
					iconKey: undefined,
				},
			},
			{ kind: 'text', content: '\n\nAdding a panel.' },
		]);
		expect(stream.streamingActions).toStrictEqual(actions);
		expect(stream.pendingApproval).toStrictEqual(approval);
		expect(stream.isStreaming).toBe(false);
	});

	it('writes visible text once per frame', async () => {
		jest.useFakeTimers();
		const live = liveStream();
		const replying = startReply(live.events);

		await live.push(textEvent('m1', 'Checking '), textEvent('m1', 'the logs.'));
		expect(streamText()).toBe('');

		const writes = jest.fn() as jest.MockedFunction<() => void>;
		const unsubscribe = useAIAssistantStore.subscribe(writes);
		jest.advanceTimersByTime(16);
		unsubscribe();

		expect(streamText()).toBe('Checking the logs.');
		expect(writes).toHaveBeenCalledTimes(1);
		await live.close();
		await replying;
	});

	it('writes text at once while the tab is hidden, where frames are paused', async () => {
		jest.useFakeTimers();
		setVisibility('hidden');
		const live = liveStream();
		const replying = startReply(live.events);

		await live.push(textEvent('m1', 'Checking '), textEvent('m1', 'the logs.'));

		expect(streamText()).toBe('Checking the logs.');
		await live.close();
		await replying;
	});

	it('writes waiting text when the tab hides', async () => {
		jest.useFakeTimers();
		const live = liveStream();
		const replying = startReply(live.events);
		await live.push(textEvent('m1', 'Checking the logs.'));

		setVisibility('hidden');

		expect(streamText()).toBe('Checking the logs.');
		await live.close();
		await replying;
	});

	it('does not send a stopped prompt when thread creation finishes late', async () => {
		const creation = holdResponse();
		chat.createThread.mockReturnValueOnce(creation.held.then(() => 'stale'));
		chat.streamEvents.mockReturnValueOnce(eventStream([]));
		const store = useAIAssistantStore.getState();
		const localId = store.startNewConversation();
		const first = store.sendMessage('Old question', { timeContext: TIME });
		store.cancelStream(localId);
		await store.sendMessage('New question', { timeContext: TIME });
		creation.release();
		await first;

		expect(chat.sendMessage).toHaveBeenCalledTimes(1);
		expect(useAIAssistantStore.getState().activeConversationId).toBe('thread-1');
		expect(lastMessage('thread-1').content).toBe('New question');
	});

	it('holds a resend until Stop releases the active execution', async () => {
		const cancellation = holdResponse();
		chat.cancelExecution.mockReturnValueOnce(cancellation.held);
		await stopBeforeStart();
		const store = useAIAssistantStore.getState();
		chat.streamEvents.mockReturnValueOnce(
			eventStream([textEvent('m2', 'New reply'), DONE]),
		);
		const second = store.sendMessage('New question', { timeContext: TIME });
		const postsBeforeCancel = chat.sendMessage.mock.calls.length;
		cancellation.release();
		await second;

		expect(postsBeforeCancel).toBe(1);
		expect(lastMessage('thread-1').content).toBe('New reply');
	});

	it('sends the next question when a stalled Stop request times out', async () => {
		jest.useFakeTimers();
		chat.cancelExecution.mockImplementationOnce(
			(_threadId, signal) =>
				new Promise((_resolve, reject) => {
					signal?.addEventListener('abort', () => reject(new Error('aborted')));
				}),
		);
		await stopBeforeStart();
		const store = useAIAssistantStore.getState();
		chat.streamEvents.mockReturnValueOnce(
			eventStream([textEvent('m2', 'New reply'), DONE]),
		);
		const second = store.sendMessage('New question', { timeContext: TIME });

		await jest.advanceTimersByTimeAsync(4999);
		expect(chat.sendMessage).toHaveBeenCalledTimes(1);

		await jest.advanceTimersByTimeAsync(1);
		await second;
		expect(chat.sendMessage).toHaveBeenCalledTimes(2);
		expect(lastMessage('thread-1').content).toBe('New reply');
	});

	it('never rejoins a reply that Stop failed to end, even on Retry', async () => {
		chat.cancelExecution.mockRejectedValueOnce(new Error('offline'));
		await stopBeforeStart();
		const store = useAIAssistantStore.getState();

		chat.sendMessage.mockRejectedValueOnce(new Error('busy'));
		await store.sendMessage('New question', { timeContext: TIME });
		chat.streamEvents.mockReturnValue(eventStream([DONE]));
		await store.retryAssistantMessage('thread-1');
		await store.sendMessage('Next question', { timeContext: TIME });

		expect(
			chat.sendMessage.mock.calls.map(([, , options]) => options),
		).toStrictEqual([
			{ canReconnect: true },
			{ canReconnect: false },
			{ canReconnect: false },
			{ canReconnect: true },
		]);
	});

	it.each(['late text', 'clean end'])(
		'preserves the replacement reply after a stopped stream returns %s',
		async (ending) => {
			const stopped = liveStream();
			const next = liveStream();
			const first = startReply(stopped.events);
			await stopped.push(textEvent('m1', 'Checking the '));

			const saved = {
				complete: true,
				createdAt: '2026-11-17T00:00:00Z',
				updatedAt: '2026-11-17T00:00:00Z',
			};
			const refreshed: ThreadDetailResponse = {
				threadId: 'thread-1',
				createdAt: saved.createdAt,
				updatedAt: saved.updatedAt,
				messages: [
					{
						...saved,
						messageId: 'q1',
						role: MessageRoleDTO.user,
						content: 'Why is checkout slow?',
					},
					{
						...saved,
						messageId: 'm1',
						role: MessageRoleDTO.assistant,
						content: 'Checking the ',
					},
				],
			};
			chat.getThreadDetail.mockResolvedValueOnce(refreshed);
			const store = useAIAssistantStore.getState();
			store.cancelStream('thread-1');
			await store.sendMessage('Too early', { timeContext: TIME });
			expect(chat.sendMessage).toHaveBeenCalledTimes(1);
			await waitFor(() =>
				expect(useAIAssistantStore.getState().streams['thread-1']).toBeUndefined(),
			);
			chat.streamEvents.mockReturnValueOnce(next.events);
			const second = store.sendMessage('Only errors', { timeContext: TIME });
			await next.push(textEvent('m2', 'Fresh '));
			if (ending === 'clean end') {
				await stopped.close();
			} else {
				stopped.pushLate(textEvent('m1', 'logs.'), DONE);
			}
			await first;
			await next.push(textEvent('m2', 'answer.', true));
			await next.close();
			await second;

			const conv = useAIAssistantStore.getState().conversations['thread-1'];
			expect(conv.messages.map((m) => m.content)).toStrictEqual([
				'Why is checkout slow?',
				'Checking the ',
				'Only errors',
				'Fresh answer.',
			]);
			expect(useAIAssistantStore.getState().streams['thread-1']).toBeUndefined();
		},
	);
});

describe('useAIAssistantStore — message context', () => {
	const context: MessageContextV2DTO = {
		page: { surface: 'service.detail' },
		mentions: [
			{
				kind: 'dashboard',
				resourceId: 'dash-1',
				resourceName: 'Checkout latency',
			},
		],
	};

	beforeEach(() => {
		jest.clearAllMocks();
		useAIAssistantStore.setState((s) => {
			s.conversations = {};
			s.streams = {};
			s.activeConversationId = null;
		});
	});

	it('keeps a selected dashboard on a live and saved correction after dismissing its receipt', async () => {
		const pickedDashboard: ManualReferenceDTO = {
			kind: 'dashboard',
			resourceId: 'dash-1',
			resourceName: 'Checkout latency',
		};
		const accepted = acceptedCorrection('exec-1');
		accepted.input.mentions = [pickedDashboard];
		const dismissed = holdResponse();
		const finish = holdResponse();
		chat.createThread.mockResolvedValue('thread-1');
		chat.sendMessage.mockResolvedValue('exec-1');
		chat.streamEvents.mockReturnValueOnce(
			(async function* events(): AsyncGenerator<SSEEvent> {
				yield accepted;
				yield {
					...accepted,
					eventId: 3,
					input: {
						...accepted.input,
						status: InputStatusDTO.dismissed,
						revision: 4,
					},
				};
				dismissed.release();
				await finish.held;
			})(),
		);

		useAIAssistantStore.getState().startNewConversation();
		const sending = useAIAssistantStore
			.getState()
			.sendMessage('Why is checkout slow?', { timeContext: TIME });
		await dismissed.held;
		const { streamingEvents } =
			useAIAssistantStore.getState().streams['thread-1'];
		finish.release();
		await sending;

		expect(streamingEvents).toMatchObject([
			{
				kind: 'steering',
				inputId: correction.inputId,
				mentions: [pickedDashboard],
			},
		]);
		expect(lastMessage('thread-1').blocks).toStrictEqual([
			{ ...correction, mentions: [pickedDashboard] },
		]);
	});

	async function askWithContext(): Promise<void> {
		chat.createThread.mockResolvedValue('thread-1');
		chat.sendMessage.mockResolvedValue('exec-1');
		chat.streamEvents.mockReturnValueOnce(eventStream([]));
		useAIAssistantStore.getState().startNewConversation();
		await useAIAssistantStore
			.getState()
			.sendMessage('Why is checkout slow?', { timeContext: TIME, context });
	}

	it('sends the V2 body', async () => {
		await askWithContext();

		expect(chat.sendMessage).toHaveBeenCalledWith(
			'thread-1',
			{ content: 'Why is checkout slow?', timeContext: TIME, context },
			{ canReconnect: true },
		);
	});

	it('keeps the context a question was sent with', async () => {
		await askWithContext();

		const conv = useAIAssistantStore.getState().conversations['thread-1'];
		expect(conv.messages[0].context).toStrictEqual(context);
	});

	it('reopens a chat with the context its questions were sent with', async () => {
		const detail: ThreadDetailResponse = {
			threadId: 'thread-1',
			createdAt: '2026-11-17T00:00:00Z',
			updatedAt: '2026-11-17T00:00:00Z',
			messages: [
				{
					messageId: 'q-1',
					role: MessageRoleDTO.user,
					content: 'Why is checkout slow?',
					context,
					createdAt: '2026-11-17T00:00:00Z',
					updatedAt: '2026-11-17T00:00:00Z',
				},
			],
		};
		chat.getThreadDetail.mockResolvedValue(detail);

		await useAIAssistantStore.getState().loadThread('thread-1');

		expect(lastMessage('thread-1').context).toStrictEqual(context);
	});
});

describe('useAIAssistantStore — unsent message', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		clearDrafts();
		useAIAssistantStore.setState((s) => {
			s.conversations = {};
			s.streams = {};
			s.activeConversationId = null;
		});
	});

	it('follows a new chat to its thread id on the first send', async () => {
		chat.createThread.mockResolvedValue('thread-1');
		chat.sendMessage.mockResolvedValue('exec-1');
		chat.streamEvents.mockReturnValueOnce(eventStream([]));
		const newChatId = useAIAssistantStore.getState().startNewConversation();

		const sending = useAIAssistantStore
			.getState()
			.sendMessage('hello', { timeContext: TIME });
		updateDraft(newChatId, (draft) => ({ ...draft, text: 'and errors?' }));
		await sending;

		expect(
			selectDraft(useAIAssistantDraftsStore.getState(), 'thread-1').text,
		).toBe('and errors?');
	});
});

describe('useAIAssistantStore — unread replies', () => {
	const summary = (threadId: string, archived: boolean): ThreadSummary => ({
		threadId,
		title: threadId,
		archived,
		createdAt: '2026-11-16T09:00:00Z',
		updatedAt: '2026-11-16T09:00:00Z',
	});

	beforeEach(() => {
		jest.clearAllMocks();
		useAIAssistantStore.setState((s) => {
			s.conversations = {};
			s.streams = {};
			s.activeConversationId = null;
			s.unreadReplyIds = [];
			s.hasLoadedThreads = false;
		});
	});

	it('keeps a new reply and its unread mark when an older history request finishes', async () => {
		const history = holdResponse();
		chat.listThreads.mockImplementation(async () => {
			await history.held;
			return { threads: [], hasMore: false };
		});
		const loading = useAIAssistantStore.getState().fetchThreads();
		chat.createThread.mockResolvedValue('thread-reply');
		chat.sendMessage.mockResolvedValue('exec');
		chat.streamEvents.mockReturnValueOnce(
			eventStream([
				{
					type: 'message',
					executionId: 'exec',
					messageId: 'm1',
					delta: 'Done',
					done: true,
				},
			]),
		);

		useAIAssistantStore.getState().startNewConversation();
		await useAIAssistantStore.getState().sendMessage('hi', { timeContext: TIME });
		history.release();
		await loading;

		expect(
			useAIAssistantStore.getState().conversations['thread-reply']?.messages,
		).toMatchObject([{ content: 'hi' }, { content: 'Done' }]);
		expect(useAIAssistantStore.getState().unreadReplyIds).toStrictEqual([
			'thread-reply',
		]);
		expect(
			JSON.parse(localStorage.getItem('ai-assistant-store') ?? '{}').state
				.unreadReplyIds,
		).toStrictEqual(['thread-reply']);
	});

	it('drops the mark when the reply is read, or its chat archived or cleared', () => {
		chat.updateThread.mockResolvedValue(summary('b', true));
		useAIAssistantStore.setState((s) => {
			['a', 'b', 'c'].forEach((id) => {
				s.conversations[id] = { id, threadId: id, messages: [], createdAt: 0 };
			});
			s.unreadReplyIds = ['a', 'b', 'c'];
		});
		const { markReplyRead, archiveConversation, clearConversation } =
			useAIAssistantStore.getState();

		markReplyRead('a');
		archiveConversation('b');
		clearConversation('c');

		expect(useAIAssistantStore.getState().unreadReplyIds).toStrictEqual([]);
	});

	it('keeps only loaded, unarchived threads once the list loads', async () => {
		chat.listThreads.mockImplementation(({ archived }) =>
			Promise.resolve({
				threads:
					archived === 'true'
						? [summary('archived', true)]
						: [summary('live', false)],
				hasMore: false,
			}),
		);
		useAIAssistantStore.setState((s) => {
			s.unreadReplyIds = ['live', 'archived', 'gone'];
		});

		await useAIAssistantStore.getState().fetchThreads();

		expect(useAIAssistantStore.getState().unreadReplyIds).toStrictEqual(['live']);
		expect(useAIAssistantStore.getState().hasLoadedThreads).toBe(true);
	});

	it('keeps every mark when the list fails to load', async () => {
		chat.listThreads.mockRejectedValue(new Error('down'));
		useAIAssistantStore.setState((s) => {
			s.unreadReplyIds = ['live'];
		});

		await useAIAssistantStore.getState().fetchThreads();

		expect(useAIAssistantStore.getState().unreadReplyIds).toStrictEqual(['live']);
		expect(useAIAssistantStore.getState().hasLoadedThreads).toBe(false);
	});
});

describe('useAIAssistantStore — loading threads', () => {
	const detail = (threadId: string): ThreadDetailResponse => ({
		threadId,
		createdAt: '2026-11-17T00:00:00Z',
		updatedAt: '2026-11-17T00:00:00Z',
		messages: [],
	});

	beforeEach(() => {
		jest.clearAllMocks();
		useAIAssistantStore.setState((s) => {
			s.conversations = {};
			s.streams = {};
			s.loadingThreadIds = [];
			s.activeConversationId = null;
		});
	});

	it.each(['done', 'cancel', 'error', 'rejection'] as const)(
		'keeps a correction when %s comes before the first assistant text',
		async (end) => {
			chat.getThreadDetail.mockResolvedValueOnce({
				...detail('chat'),
				activeExecutionId: 'run',
			});
			chat.streamEvents.mockReturnValueOnce(
				(async function* events(): AsyncGenerator<SSEEvent> {
					yield acceptedCorrection('run');
					if (end === 'rejection') {
						yield {
							type: 'tool_call',
							executionId: 'run',
							toolCallId: 'lookup',
							toolName: 'get_dashboard',
							toolInput: {},
						};
						yield {
							type: 'approval',
							executionId: 'run',
							approvalId: 'request',
							actionType: ApprovalActionTypeDTO.modify,
							resourceType: 'dashboard',
							summary: 'Change alert threshold',
						};
					} else if (end === 'cancel') {
						// Cancel can be acknowledged before the worker has committed its final reply.
						chat.cancelExecution.mockResolvedValueOnce({
							executionId: 'run',
							state: 'canceled',
						});
						chat.getThreadDetail.mockResolvedValueOnce({
							...detail('chat'),
							activeExecutionId: 'run',
						});
						useAIAssistantStore.getState().cancelStream('chat');
					} else if (end === 'error') {
						yield errorEvent(
							'run',
							ErrorCodeDTO.internal_error,
							RetryActionDTO.manual,
						);
					}
				})(),
			);

			const store = useAIAssistantStore.getState();
			await store.loadThread('chat');
			if (end === 'rejection') {
				await store.rejectAction('chat', 'request');
			}

			const { messages } = useAIAssistantStore.getState().conversations.chat;
			expect(messages).toMatchObject([
				{
					blocks:
						end === 'rejection'
							? [correction, { type: 'tool_call', toolName: 'get_dashboard' }]
							: [correction],
				},
				...(end === 'error' ? [{ isError: true }] : []),
			]);
		},
	);

	it('restores corrections from a stopped turn and replays the active checkpoint only once', async () => {
		const saved = {
			role: MessageRoleDTO.assistant,
			complete: false,
			createdAt: '2026-11-17T00:00:00Z',
			updatedAt: '2026-11-17T00:00:01Z',
		};
		const earlier = { ...correction, inputId: 'prior', content: 'Check errors.' };
		const response: ThreadDetailResponse = {
			...detail('chat'),
			activeExecutionId: 'run',
			messages: [
				{
					...saved,
					messageId: 'stopped',
					executionId: 'old',
					content: null,
					blocks: [
						{
							...earlier,
							mentions: [
								{ kind: 'service', resourceId: 'checkout' },
								{ kind: 'alert', resourceId: null },
							],
						},
					],
				},
				{
					...saved,
					messageId: 'current',
					executionId: 'run',
					content: 'Loading',
					blocks: [correction],
				},
			],
		};
		chat.getThreadDetail.mockResolvedValueOnce(response);
		chat.streamEvents.mockReturnValueOnce(
			eventStream([
				acceptedCorrection('run'),
				{
					type: 'message',
					messageId: 'current',
					executionId: 'run',
					delta: 'Ready',
					done: true,
				},
			]),
		);

		await useAIAssistantStore.getState().loadThread('chat');

		expect(
			useAIAssistantStore.getState().conversations.chat.messages,
		).toMatchObject([
			{
				id: 'stopped',
				blocks: [
					{
						...earlier,
						mentions: [{ kind: 'service', resourceId: 'checkout' }],
					},
				],
			},
			{ id: 'current', blocks: [correction, { type: 'text', content: 'Ready' }] },
		]);
	});

	it.each(['before', 'after'])(
		'restores one saved reply across two loads when replay stops %s the correction',
		async (phase) => {
			const text = { type: 'text', content: 'Checking checkout latency.' };
			const snapshot = {
				...detail('chat'),
				activeExecutionId: 'run',
				messages: [
					{
						messageId: 'current',
						executionId: 'run',
						role: MessageRoleDTO.assistant,
						content: text.content,
						blocks: [text, correction],
					},
				],
			};
			chat.getThreadDetail
				.mockResolvedValueOnce(snapshot)
				.mockResolvedValueOnce(snapshot);
			chat.streamEvents.mockReturnValueOnce(
				eventStream([
					...(phase === 'after' ? [acceptedCorrection('run')] : []),
					errorEvent('run', ErrorCodeDTO.replay_unavailable, RetryActionDTO.none),
				]),
			);

			const { loadThread } = useAIAssistantStore.getState();
			await Promise.all([loadThread('chat'), loadThread('chat')]);

			expect(
				useAIAssistantStore.getState().conversations.chat.messages,
			).toMatchObject([
				{ id: 'current', content: text.content, blocks: [text, correction] },
				{
					isError: true,
					content: 'The live reply is unavailable. Checking for saved updates…',
				},
			]);
		},
	);

	it.each([
		['archiveConversation', { archived: true }],
		['clearConversation', { threadId: undefined }],
	] as const)(
		'ignores a background response after %s',
		async (action, expected) => {
			const store = useAIAssistantStore.getState();
			chat.getThreadDetail.mockResolvedValueOnce(detail('chat'));
			await store.loadThread('chat');
			chat.updateThread.mockResolvedValueOnce(undefined);
			chat.getThreadDetail.mockResolvedValueOnce({
				...detail('chat'),
				activeExecutionId: 'run',
			});

			const loading = store.loadThread('chat', { background: true });
			store[action]('chat');
			await loading;

			const { conversations, loadingThreadIds } = useAIAssistantStore.getState();
			expect(loadingThreadIds).toStrictEqual([]);
			expect(chat.streamEvents).not.toHaveBeenCalled();
			expect(conversations.chat).toMatchObject(expected);
		},
	);

	it('keeps each thread loading until its own request settles', async () => {
		let resolveA: (value: ThreadDetailResponse) => void = () => undefined;
		let rejectB: (reason: Error) => void = () => undefined;
		chat.getThreadDetail
			.mockReturnValueOnce(
				new Promise((resolve) => {
					resolveA = resolve;
				}),
			)
			.mockReturnValueOnce(
				new Promise((_resolve, reject) => {
					rejectB = reject;
				}),
			);
		jest.spyOn(console, 'error').mockImplementation(() => undefined);

		const loadA = useAIAssistantStore.getState().loadThread('a');
		const loadB = useAIAssistantStore.getState().loadThread('b');
		expect(useAIAssistantStore.getState().loadingThreadIds).toStrictEqual([
			'a',
			'b',
		]);

		resolveA(detail('a'));
		await loadA;
		expect(useAIAssistantStore.getState().loadingThreadIds).toStrictEqual(['b']);
		expect(useAIAssistantStore.getState().activeConversationId).toBe('b');

		rejectB(new Error('network'));
		await loadB;
		expect(useAIAssistantStore.getState().loadingThreadIds).toStrictEqual([]);
	});
});

describe('openNewAIAssistantChat', () => {
	const reply: Message = {
		id: 'm1',
		role: 'assistant',
		content: 'Hi',
		createdAt: 0,
	};

	beforeEach(() => {
		useAIAssistantStore.setState((s) => {
			s.conversations = {};
			s.activeConversationId = null;
			s.isDrawerOpen = false;
		});
	});

	it('opens the drawer on a new chat, leaving the open one as it was', () => {
		useAIAssistantStore.setState((s) => {
			s.conversations.old = {
				id: 'old',
				threadId: 'old',
				messages: [reply],
				createdAt: 0,
			};
			s.activeConversationId = 'old';
		});

		openNewAIAssistantChat();

		const { activeConversationId, conversations, isDrawerOpen } =
			useAIAssistantStore.getState();
		expect(activeConversationId).not.toBe('old');
		expect(conversations[activeConversationId ?? ''].messages).toStrictEqual([]);
		expect(conversations.old.messages).toStrictEqual([reply]);
		expect(isDrawerOpen).toBe(true);
	});

	it('reuses the open chat while nothing has been sent in it', () => {
		useAIAssistantStore.setState((s) => {
			s.conversations.blank = { id: 'blank', messages: [], createdAt: 0 };
			s.activeConversationId = 'blank';
		});

		openNewAIAssistantChat();

		expect(useAIAssistantStore.getState().activeConversationId).toBe('blank');
		expect(
			Object.keys(useAIAssistantStore.getState().conversations),
		).toStrictEqual(['blank']);
	});
});

describe('history list', () => {
	beforeEach(() => {
		useAIAssistantStore.setState((s) => {
			s.isDrawerOpen = false;
			s.isModalOpen = false;
			s.isHistoryOpen = false;
		});
	});

	it('closes the panel when it opens', () => {
		useAIAssistantStore.setState((s) => {
			s.isDrawerOpen = true;
		});

		useAIAssistantStore.getState().setHistoryOpen(true);

		const { isHistoryOpen, isDrawerOpen } = useAIAssistantStore.getState();
		expect(isHistoryOpen).toBe(true);
		expect(isDrawerOpen).toBe(false);
	});

	it.each([
		['panel', (): void => useAIAssistantStore.getState().openDrawer()],
		['popup chat', (): void => useAIAssistantStore.getState().openModal()],
	])('closes when the %s opens', (_surface, open) => {
		useAIAssistantStore.getState().setHistoryOpen(true);

		open();

		expect(useAIAssistantStore.getState().isHistoryOpen).toBe(false);
	});
});

describe('useAIAssistantStore — summarizing earlier messages', () => {
	const compactionEvent = (compaction: CompactionStatusDTO): SSEEvent => ({
		type: 'status',
		executionId: 'exec-1',
		state: ExecutionStateDTO.running,
		compaction,
	});

	const isCompacting = (conversationId: string): boolean | undefined =>
		useAIAssistantStore.getState().streams[conversationId]?.isCompacting;

	beforeEach(() => {
		jest.clearAllMocks();
		useAIAssistantStore.setState((s) => {
			s.conversations = {};
			s.streams = {};
			s.loadingThreadIds = [];
			s.activeConversationId = null;
		});
	});

	it.each([
		CompactionStatusDTO.completed,
		CompactionStatusDTO.skipped,
		CompactionStatusDTO.failed,
	])('shows the status until %s, without failing the reply', async (end) => {
		let releaseEnd: () => void = () => undefined;
		let releaseDone: () => void = () => undefined;
		const endGate = new Promise<void>((resolve) => {
			releaseEnd = resolve;
		});
		const doneGate = new Promise<void>((resolve) => {
			releaseDone = resolve;
		});
		async function* stream(): AsyncGenerator<SSEEvent> {
			yield compactionEvent(CompactionStatusDTO.started);
			await endGate;
			yield compactionEvent(end);
			await doneGate;
		}
		chat.createThread.mockResolvedValue('thread-1');
		chat.sendMessage.mockResolvedValue('exec-1');
		chat.streamEvents.mockReturnValueOnce(stream());

		useAIAssistantStore.getState().startNewConversation();
		const send = useAIAssistantStore
			.getState()
			.sendMessage('hello', { timeContext: TIME });

		await waitFor(() => expect(isCompacting('thread-1')).toBe(true));
		releaseEnd();
		await waitFor(() => expect(isCompacting('thread-1')).toBe(false));
		expect(
			useAIAssistantStore.getState().streams['thread-1'].streamingStatus,
		).toBe(ExecutionStateDTO.running);
		releaseDone();
		await send;

		const { messages } = useAIAssistantStore.getState().conversations['thread-1'];
		expect(messages.some((m) => m.isError)).toBe(false);
	});

	it('restores the status when a reopened thread replays a running summary', async () => {
		let release: () => void = () => undefined;
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		async function* replay(): AsyncGenerator<SSEEvent> {
			yield compactionEvent(CompactionStatusDTO.started);
			yield compactionEvent(CompactionStatusDTO.completed);
			yield compactionEvent(CompactionStatusDTO.started);
			await gate;
		}
		chat.getThreadDetail.mockResolvedValue({
			threadId: 'thread-1',
			createdAt: '2026-12-22T00:00:00Z',
			updatedAt: '2026-12-22T00:00:00Z',
			messages: [],
			activeExecutionId: 'exec-1',
		});
		chat.streamEvents.mockReturnValueOnce(replay());

		const load = useAIAssistantStore.getState().loadThread('thread-1');

		await waitFor(() => expect(isCompacting('thread-1')).toBe(true));
		release();
		await load;
	});
});
