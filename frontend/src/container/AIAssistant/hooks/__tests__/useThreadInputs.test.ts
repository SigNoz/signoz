import { AI_API_PATH, setAIBackendUrl } from 'api/AIAPIInstance';
import * as chat from 'api/ai-assistant/chat';
import type {
	CreateThreadInput,
	ThreadInput,
} from 'api/ai-assistant/threadInputs.types';
import { rest, server } from 'mocks-server/server';
import MockQueryClientProvider from 'providers/test/MockQueryClientProvider';
import { holdResponse } from 'tests/holdResponse';
import { act, renderHook, waitFor } from 'tests/test-utils';

import { useAIAssistantStore } from '../../store/useAIAssistantStore';
import type { ConversationStreamState } from '../../types';
import { useSendFollowUp } from '../useSendFollowUp';
import { useThreadInputs } from '../useThreadInputs';

const base = 'http://ai-assistant.test';
const thread = `${base}${AI_API_PATH}/threads/chat`;
const inputs = `${thread}/inputs`;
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
	inputId: 'item',
	executionId: 'run',
	mode: 'queue',
	status: 'queued',
	content: 'Check logs',
	revision: 1,
};

function openChat(running = true): void {
	useAIAssistantStore.setState({
		activeConversationId: 'chat',
		conversations: {
			chat: { id: 'chat', threadId: 'chat', messages: [], createdAt: 1 },
		},
		streams: running ? { chat: stream } : {},
	});
}

function renderInputs(): {
	result: { current: ReturnType<typeof useThreadInputs> };
} {
	return renderHook(() => useThreadInputs('chat'), {
		wrapper: MockQueryClientProvider,
	});
}

beforeAll(() => setAIBackendUrl(base));
afterAll(() => setAIBackendUrl(null));
afterEach(() => {
	jest.restoreAllMocks();
	useAIAssistantStore.setState(initial, true);
});

it.each(['queue', 'steer'] as const)(
	'sends %s to the active run, attaching page context only to a queued message',
	async (mode) => {
		openChat();
		const contexts: chat.MessageContext[] = [
			{ source: 'auto', type: 'dashboard', resourceId: 'checkout' },
		];
		const items: ThreadInput[] = [];
		const requests: CreateThreadInput[] = [];
		server.use(
			rest.get(inputs, (_, res, ctx) =>
				res(ctx.json({ items, activeExecutionId: 'run', steeringEnabled: true })),
			),
			rest.post<CreateThreadInput>(inputs, (req, res, ctx) => {
				requests.push(req.body);
				items.push({
					...queued,
					mode,
					inputId: req.body.inputId,
					status: mode === 'queue' ? 'queued' : 'sending',
				});
				return res(ctx.json(items[0]));
			}),
		);
		const { result } = renderInputs();
		await waitFor(() => expect(result.current.canSteer).toBe(true));

		await act(async () => {
			await expect(
				result.current.submit(mode, queued.content, contexts),
			).resolves.toBe(true);
		});

		expect(requests).toStrictEqual([
			{
				inputId: expect.stringMatching(/^[a-f0-9-]{36}$/),
				executionId: 'run',
				content: queued.content,
				mode,
				...(mode === 'queue' ? { contexts } : {}),
			},
		]);
		await waitFor(() => expect(result.current.items).toStrictEqual(items));
		expect(useAIAssistantStore.getState().streams.chat).toStrictEqual(stream);
	},
);

it('accepts follow-ups if an idle queue read overlaps the start of a reply', async () => {
	openChat(false);
	const reading = holdResponse();
	const idle = holdResponse();
	let running = false;
	server.use(
		rest.get(inputs, async (_, res, ctx) => {
			const activeExecutionId = running ? 'run' : null;
			if (!running) {
				reading.release();
				await idle.held;
			}
			return res(
				ctx.json({ items: [], activeExecutionId, steeringEnabled: true }),
			);
		}),
	);
	const { result } = renderInputs();
	await reading.held;
	act(() => {
		useAIAssistantStore.setState({
			streams: { chat: { ...stream, executionId: undefined } },
		});
	});
	running = true;
	act(() => openChat());
	idle.release();
	await waitFor(() => expect(result.current.canSubmit).toBe(true));
});

it('queues a suggested action without replacing the current reply', async () => {
	openChat();
	const items: ThreadInput[] = [];
	server.use(
		rest.get(inputs, (_, res, ctx) =>
			res(ctx.json({ items, activeExecutionId: 'run', steeringEnabled: false })),
		),
		rest.post<CreateThreadInput>(inputs, (req, res, ctx) => {
			items.push({ ...queued, ...req.body });
			return res(ctx.json(items[0]));
		}),
	);
	const { result: composer } = renderInputs();
	await waitFor(() => expect(composer.current.canSubmit).toBe(true));
	const { result } = renderHook(useSendFollowUp);
	await act(async () => {
		await expect(result.current.sendFollowUp('Check traces')).resolves.toBe(true);
	});
	expect(composer.current.items[0]).toMatchObject({
		content: 'Check traces',
		mode: 'queue',
	});
	expect(useAIAssistantStore.getState().streams.chat).toStrictEqual(stream);
});

it('shows how to free space when the queue is full', async () => {
	openChat();
	server.use(
		rest.get(inputs, (_, res, ctx) =>
			res(
				ctx.json({ items: [], activeExecutionId: 'run', steeringEnabled: true }),
			),
		),
		rest.post(inputs, (_, res, ctx) =>
			res(ctx.status(409), ctx.json({ error: { code: 'input_limit' } })),
		),
	);
	const { result } = renderInputs();
	await waitFor(() => expect(result.current.canSubmit).toBe(true));
	await act(async () => {
		await expect(result.current.submit('queue', queued.content)).resolves.toBe(
			false,
		);
	});
	expect(result.current.error).toMatch(/remove a pending message/i);
});

it('recognizes a saved input even if the acknowledgement failed', async () => {
	openChat();
	const items: ThreadInput[] = [];
	server.use(
		rest.get(inputs, (_, res, ctx) =>
			res(ctx.json({ items, activeExecutionId: 'run', steeringEnabled: true })),
		),
		rest.post<CreateThreadInput>(inputs, (req, res, ctx) => {
			items.push({ ...queued, ...req.body });
			return res(ctx.status(503), ctx.json({}));
		}),
	);
	const { result } = renderInputs();
	await waitFor(() => expect(result.current.canSubmit).toBe(true));
	await act(async () => {
		await expect(result.current.submit('queue', queued.content)).resolves.toBe(
			true,
		);
	});
	expect(result.current.items).toStrictEqual(items);
	expect(result.current.error).toBeNull();
});

it('reuses a submission id after a lost response but not after a successful save', async () => {
	openChat();
	const ids: string[] = [];
	server.use(
		rest.get(inputs, (_, res, ctx) =>
			res(
				ctx.json({ items: [], activeExecutionId: 'run', steeringEnabled: true }),
			),
		),
		rest.post<CreateThreadInput>(inputs, (req, res, ctx) => {
			ids.push(req.body.inputId);
			if (ids.length === 1) {
				return res(ctx.status(503), ctx.json({}));
			}
			return res(ctx.json({ ...queued, inputId: req.body.inputId }));
		}),
	);
	const { result } = renderInputs();
	await waitFor(() => expect(result.current.canSubmit).toBe(true));
	await act(async () => {
		await expect(result.current.submit('queue', queued.content)).resolves.toBe(
			false,
		);
		await expect(result.current.submit('queue', queued.content)).resolves.toBe(
			true,
		);
		await expect(result.current.submit('queue', queued.content)).resolves.toBe(
			true,
		);
	});
	expect(ids[1]).toBe(ids[0]);
	expect(ids[2]).not.toBe(ids[1]);
});

it('keeps the queue visible while a stopped run settles and removes the held revision', async () => {
	openChat();
	const closing = holdResponse();
	let stopped = false;
	let removed: string | null = null;
	const held: ThreadInput = { ...queued, status: 'held', revision: 2 };
	server.use(
		rest.get(inputs, async (_, res, ctx) => {
			if (stopped) {
				await closing.held;
			}
			const items = stopped ? [held] : [queued];
			return res(
				ctx.json({
					items: removed ? [] : items,
					activeExecutionId: stopped ? null : 'run',
					steeringEnabled: true,
				}),
			);
		}),
		rest.delete(`${inputs}/item`, (req, res, ctx) => {
			removed = req.url.searchParams.get('revision');
			return res(ctx.json({ ...held, status: 'canceled', revision: 3 }));
		}),
	);
	const { result } = renderInputs();
	await waitFor(() => expect(result.current.items).toStrictEqual([queued]));
	stopped = true;
	act(() => {
		useAIAssistantStore.setState({ streams: {} });
	});
	expect(result.current.items).toStrictEqual([queued]);
	closing.release();
	await waitFor(() => expect(result.current.items).toStrictEqual([held]));
	await act(async () => {
		await expect(result.current.remove(held)).resolves.toBe(true);
	});
	expect(removed).toBe('2');
	await waitFor(() => expect(result.current.items).toStrictEqual([]));
});

it('refreshes an edit conflict without overwriting a newer revision', async () => {
	openChat();
	let item = queued;
	let patch: unknown;
	server.use(
		rest.get(inputs, (_, res, ctx) =>
			res(
				ctx.json({
					items: [item],
					activeExecutionId: 'run',
					steeringEnabled: false,
				}),
			),
		),
		rest.patch(`${inputs}/item`, (req, res, ctx) => {
			patch = req.body;
			item = { ...queued, revision: 2, content: 'Updated elsewhere' };
			return res(ctx.status(409), ctx.json({ error: { code: 'input_conflict' } }));
		}),
	);
	const { result } = renderInputs();
	await waitFor(() => expect(result.current.canSubmit).toBe(true));
	expect(result.current.canSteer).toBe(false);

	await act(async () => {
		await expect(result.current.edit(queued, 'Check new logs')).resolves.toBe(
			false,
		);
	});

	expect(patch).toStrictEqual({ revision: 1, content: 'Check new logs' });
	await waitFor(() => expect(result.current.items).toStrictEqual([item]));
	expect(result.current.error).toMatch(/conversation changed/i);
});

it('submits a held message once and reloads the saved turn even if it finished quickly', async () => {
	openChat(false);
	const item: ThreadInput = { ...queued, status: 'held' };
	let sent = false;
	server.use(
		rest.get(inputs, (_, res, ctx) =>
			res(ctx.json({ items: sent ? [] : [item], activeExecutionId: null })),
		),
		rest.post<{ revision: number }>(`${inputs}/item/send`, (req, res, ctx) => {
			sent = req.body.revision === 1;
			return res(ctx.json({ executionId: 'next' }));
		}),
		rest.get(thread, (_, res, ctx) =>
			res(
				ctx.json({
					threadId: 'chat',
					messages: [{ messageId: 'prompt', role: 'user', content: item.content }],
				}),
			),
		),
	);
	const { result } = renderInputs();
	await waitFor(() => expect(result.current.items).toStrictEqual([item]));

	await act(async () => {
		await expect(result.current.send(item)).resolves.toBe(true);
	});

	await waitFor(() => expect(result.current.items).toStrictEqual([]));
	await waitFor(() => {
		const { messages } = useAIAssistantStore.getState().conversations.chat;
		expect(messages[0]).toMatchObject({ role: 'user', content: item.content });
	});
});

it('hydrates saved steering blocks alongside the original reply', async () => {
	openChat(false);
	const steering = {
		type: 'steering',
		inputId: 'guide',
		content: 'Limit to prod',
	};
	const text = { type: 'text', content: 'Checking production' };
	server.use(
		rest.get(thread, (_, res, ctx) =>
			res(
				ctx.json({
					threadId: 'chat',
					messages: [
						{
							messageId: 'reply',
							role: 'assistant',
							content: text.content,
							blocks: [steering, text],
						},
					],
				}),
			),
		),
	);
	await useAIAssistantStore.getState().loadThread('chat');
	const { messages } = useAIAssistantStore.getState().conversations.chat;
	expect(messages[0].blocks).toStrictEqual([steering, text]);
});

it('shows acknowledged steering once in the reply after stream replay', async () => {
	openChat(false);
	server.use(
		rest.get(thread, (_, res, ctx) =>
			res(ctx.json({ threadId: 'chat', activeExecutionId: 'run', messages: [] })),
		),
	);
	jest
		.spyOn(chat, 'streamEvents')
		.mockImplementation(
			async function* events(executionId): AsyncGenerator<chat.SSEEvent> {
				const event: chat.SSEEvent = {
					type: 'input_status',
					executionId,
					eventId: 3,
					input: { ...queued, mode: 'steer', status: 'accepted' },
				};
				yield { ...event, eventId: 1, input: queued };
				yield event;
				yield event;
				yield {
					type: 'message',
					executionId,
					messageId: 'reply',
					delta: 'Checked',
					done: true,
				};
			},
		);
	await useAIAssistantStore.getState().loadThread('chat');
	const { messages } = useAIAssistantStore.getState().conversations.chat;
	expect(messages[0].blocks).toStrictEqual([
		{ type: 'steering', inputId: queued.inputId, content: queued.content },
		{ type: 'text', content: 'Checked' },
	]);
});

it.each(['start', 'stream'])(
	'preserves a new reply when the canceled %s finishes late',
	async (phase) => {
		openChat(false);
		const started = holdResponse();
		const canceled = holdResponse();
		const resumed = holdResponse();
		const finish = holdResponse();
		server.use(
			rest.post<{ content: string }>(
				`${thread}/messages`,
				async (req, res, ctx) => {
					if (req.body.content === 'first' && phase === 'start') {
						started.release();
						await canceled.held;
					}
					return res(ctx.json({ executionId: req.body.content }));
				},
			),
			rest.post(`${base}${AI_API_PATH}/cancel`, (_, res, ctx) =>
				res(ctx.json({})),
			),
		);
		jest
			.spyOn(chat, 'streamEvents')
			.mockImplementation(
				async function* events(id): AsyncGenerator<chat.SSEEvent> {
					if (id === 'first') {
						started.release();
						await canceled.held;
						return;
					}
					resumed.release();
					await finish.held;
					yield {
						type: 'message',
						executionId: id,
						messageId: 'reply',
						delta: 'Done',
						done: true,
					};
				},
			);
		const { sendMessage, cancelStream } = useAIAssistantStore.getState();
		const first = sendMessage('first');
		await started.held;
		cancelStream('chat');
		const next = sendMessage('second');
		await resumed.held;
		canceled.release();
		await first;
		finish.release();
		await next;
		const { messages } = useAIAssistantStore.getState().conversations.chat;
		expect(messages.map((m) => m.content)).toStrictEqual([
			'first',
			'second',
			'Done',
		]);
	},
);

it('rejoins a missed handoff and releases the composer when the new run fails', async () => {
	openChat(false);
	server.use(
		rest.get(inputs, (_, res, ctx) =>
			res(
				ctx.json({ items: [], activeExecutionId: 'next', steeringEnabled: true }),
			),
		),
		rest.get(thread, (_, res, ctx) =>
			res(ctx.json({ threadId: 'chat', activeExecutionId: 'next', messages: [] })),
		),
	);
	jest
		.spyOn(chat, 'streamEvents')
		.mockImplementation(
			async function* events(id): AsyncGenerator<chat.SSEEvent> {
				yield {
					type: 'message',
					executionId: id,
					messageId: 'reply',
					delta: 'Checking',
					done: false,
				};
				throw new Error('Stream failed');
			},
		);
	renderInputs();
	await waitFor(() => {
		const { messages } = useAIAssistantStore.getState().conversations.chat;
		expect(messages[0]).toMatchObject({ isError: true });
	});
	expect(useAIAssistantStore.getState().streams.chat).toBeUndefined();
});

it('reconciles a steering status and follows a queued turn without switching back to its chat', async () => {
	openChat(false);
	const incoming = holdResponse();
	const finished = holdResponse();
	const item: ThreadInput = { ...queued, mode: 'steer', status: 'sending' };
	let run = 'run';
	server.use(
		rest.get(inputs, (_, res, ctx) =>
			res(
				ctx.json({ items: [item], activeExecutionId: run, steeringEnabled: true }),
			),
		),
		rest.get(thread, (_, res, ctx) =>
			res(
				ctx.json({
					threadId: 'chat',
					activeExecutionId: run,
					messages:
						run === 'next'
							? [{ messageId: 'queued', role: 'user', content: 'Compare' }]
							: [],
				}),
			),
		),
	);
	jest
		.spyOn(chat, 'streamEvents')
		.mockImplementation(
			async function* events(id): AsyncGenerator<chat.SSEEvent> {
				if (id === 'run') {
					await incoming.held;
					const stale = { ...item };
					item.status = 'accepted';
					item.revision += 1;
					yield { type: 'input_status', executionId: id, eventId: 2, input: stale };
					await finished.held;
					run = 'next';
					yield {
						type: 'done',
						executionId: id,
						nextExecutionId: run,
						tokenInput: 0,
						tokenOutput: 0,
						latencyMs: 5,
					};
				} else {
					yield {
						type: 'message',
						executionId: id,
						messageId: 'reply',
						delta: 'Compared',
						done: true,
					};
				}
			},
		);
	const opening = useAIAssistantStore.getState().loadThread('chat');
	const { result } = renderInputs();
	await waitFor(() => expect(result.current.canSteer).toBe(true));
	await act(async () => incoming.release());
	await waitFor(() => expect(result.current.items[0].status).toBe('accepted'));

	await act(async () => {
		useAIAssistantStore.getState().setActiveConversation('other');
		finished.release();
		await opening;
	});

	await waitFor(() => {
		const { messages } = useAIAssistantStore.getState().conversations.chat;
		expect(messages.map((m) => m.content)).toStrictEqual(['Compare', 'Compared']);
	});
	expect(useAIAssistantStore.getState().activeConversationId).toBe('other');
});
