import { createElement, type ReactNode } from 'react';
import {
	type CreateThreadInputV2DTO,
	ErrorCodeDTO,
	InputModeDTO,
	InputStatusDTO,
	type ManualReferenceDTO,
	type MessageContextV2DTO,
	type MessageTimeContextDTO,
	type PageContextDTO,
	RetryActionDTO,
	type ThreadInputDTO,
} from '@signozhq/noz-client';
import { AI_API_PATH, setAIBackendUrl } from 'api/AIAPIInstance';
import * as chat from 'api/ai-assistant/chat';
import { rest, server } from 'mocks-server/server';
import MockQueryClientProvider from 'providers/test/MockQueryClientProvider';
import TimezoneProvider from 'providers/Timezone';
import { holdResponse } from 'tests/holdResponse';
import { act, renderHook, waitFor } from 'tests/test-utils';

import { useAIAssistantStore } from '../../store/useAIAssistantStore';
import type {
	ConversationStreamState,
	UseThreadInputsReturn,
} from '../../types';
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
	isCompacting: false,
};
const queued: ThreadInputDTO = {
	inputId: 'item',
	executionId: 'run',
	mode: InputModeDTO.queue,
	status: InputStatusDTO.queued,
	content: 'Check logs',
	revision: 1,
};

const page: PageContextDTO = { surface: 'dashboard.detail' };
const withPage = (mentions?: ManualReferenceDTO[]): MessageContextV2DTO => ({
	page,
	...(mentions?.length ? { mentions } : {}),
});
const TIME: MessageTimeContextDTO = { capturedAtMs: 1, timeZone: 'UTC' };

function Providers({ children }: { children: ReactNode }): JSX.Element {
	return createElement(
		MockQueryClientProvider,
		null,
		createElement(TimezoneProvider, null, children),
	);
}

function openChat(running = true): void {
	useAIAssistantStore.setState({
		activeConversationId: 'chat',
		conversations: {
			chat: { id: 'chat', threadId: 'chat', messages: [], createdAt: 1 },
		},
		streams: running ? { chat: stream } : {},
	});
}

function renderInputs(buildContext?: typeof withPage): {
	result: { current: UseThreadInputsReturn };
	unmount: () => void;
} {
	return renderHook(() => useThreadInputs('chat', false, buildContext), {
		wrapper: Providers,
	});
}

beforeAll(() => setAIBackendUrl(base));
afterAll(() => setAIBackendUrl(null));
afterEach(() => {
	jest.restoreAllMocks();
	useAIAssistantStore.setState(initial, true);
});

it.each([InputModeDTO.queue, InputModeDTO.steer])(
	'sends %s to the active run, attaching page context only to a queued message',
	async (mode) => {
		openChat();
		const items: ThreadInputDTO[] = [];
		const requests: CreateThreadInputV2DTO[] = [];
		server.use(
			rest.get(inputs, (_, res, ctx) =>
				res(ctx.json({ items, activeExecutionId: 'run' })),
			),
			rest.post<CreateThreadInputV2DTO>(inputs, (req, res, ctx) => {
				requests.push(req.body);
				items.push({
					...queued,
					mode,
					inputId: req.body.inputId,
					status:
						mode === InputModeDTO.queue
							? InputStatusDTO.queued
							: InputStatusDTO.sending,
				});
				return res(ctx.json(items[0]));
			}),
		);
		const { result } = renderInputs(withPage);
		await waitFor(() => expect(result.current.canSubmit).toBe(true));

		await act(async () => {
			await expect(result.current.submit(mode, queued.content)).resolves.toBe(
				true,
			);
		});

		expect(requests).toStrictEqual([
			{
				inputId: expect.stringMatching(/^[a-f0-9-]{36}$/),
				executionId: 'run',
				content: queued.content,
				mode,
				timeContext: {
					capturedAtMs: expect.any(Number),
					timeZone: expect.any(String),
				},
				...(mode === InputModeDTO.queue ? { context: { page } } : {}),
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
			return res(ctx.json({ items: [], activeExecutionId }));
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

it('queues a suggested action with the current page context without replacing the reply', async () => {
	openChat();
	const requests: CreateThreadInputV2DTO[] = [];
	server.use(
		rest.get(inputs, (_, res, ctx) =>
			res(ctx.json({ items: [], activeExecutionId: 'run' })),
		),
		rest.post<CreateThreadInputV2DTO>(inputs, (req, res, ctx) => {
			requests.push(req.body);
			return res(ctx.json({ ...queued, inputId: req.body.inputId }));
		}),
	);
	const { result: composer, rerender } = renderHook(
		(buildContext?: typeof withPage) =>
			useThreadInputs('chat', false, buildContext),
		{ wrapper: Providers },
	);
	await waitFor(() => expect(composer.current.canSubmit).toBe(true));
	const { result } = renderHook(useSendFollowUp, { wrapper: TimezoneProvider });
	rerender(withPage);
	await act(async () => {
		await expect(result.current.sendFollowUp('Check traces')).resolves.toBe(true);
	});
	expect(requests).toMatchObject([
		{ content: 'Check traces', mode: InputModeDTO.queue, context: { page } },
	]);
	expect(useAIAssistantStore.getState().streams.chat).toStrictEqual(stream);
});

it('retries a transient queue read failure during a reply', async () => {
	jest.useFakeTimers();
	try {
		openChat();
		server.use(
			rest.get(inputs, (_, res, ctx) => res.once(ctx.status(503))),
			rest.get(inputs, (_, res, ctx) =>
				res(
					ctx.json({
						items: [queued],
						activeExecutionId: 'run',
					}),
				),
			),
		);
		const { result } = renderInputs();
		await waitFor(() => expect(result.current.error).toMatch(/retrying/i));
		expect(result.current.canSubmit).toBe(false);
		await act(async () => jest.advanceTimersByTimeAsync(3000));
		await waitFor(() => expect(result.current.canSubmit).toBe(true));
		expect(result.current.items).toStrictEqual([queued]);
		expect(result.current.error).toBeNull();
	} finally {
		jest.useRealTimers();
	}
});

it('shows how to free space only while the affected run is active', async () => {
	openChat();
	server.use(
		rest.get(inputs, (_, res, ctx) =>
			res(ctx.json({ items: [], activeExecutionId: 'run' })),
		),
		rest.post(inputs, (_, res, ctx) =>
			res(ctx.status(409), ctx.json({ error: { code: 'input_limit' } })),
		),
	);
	const { result } = renderInputs();
	await waitFor(() => expect(result.current.canSubmit).toBe(true));
	await act(async () => {
		await expect(
			result.current.submit(InputModeDTO.queue, queued.content),
		).resolves.toBe(false);
	});
	expect(result.current.error).toMatch(/remove a pending message/i);
	act(() => openChat(false));
	await waitFor(() => expect(result.current.error).toBeNull());
});

it('recognizes a saved input even if the acknowledgement failed', async () => {
	openChat();
	const items: ThreadInputDTO[] = [];
	server.use(
		rest.get(inputs, (_, res, ctx) =>
			res(ctx.json({ items, activeExecutionId: 'run' })),
		),
		rest.post<CreateThreadInputV2DTO>(inputs, (req, res, ctx) => {
			items.push({ ...queued, ...req.body });
			return res(ctx.status(503), ctx.json({}));
		}),
	);
	const { result } = renderInputs();
	await waitFor(() => expect(result.current.canSubmit).toBe(true));
	await act(async () => {
		await expect(
			result.current.submit(InputModeDTO.queue, queued.content),
		).resolves.toBe(true);
	});
	expect(result.current.items).toStrictEqual(items);
	expect(result.current.error).toBeNull();
});

it('reuses steering IDs only when the explicit selection is unchanged', async () => {
	openChat();
	const service: ManualReferenceDTO = {
		kind: 'service',
		resourceId: 'checkout',
	};
	const other = { ...service, resourceId: 'orders' };
	const requests: CreateThreadInputV2DTO[] = [];
	server.use(
		rest.get(inputs, (_, res, ctx) =>
			res(ctx.json({ items: [], activeExecutionId: 'run' })),
		),
		rest.post<CreateThreadInputV2DTO>(inputs, (req, res, ctx) => {
			requests.push(req.body);
			return res(ctx.status(503), ctx.json({}));
		}),
	);
	const { result } = renderInputs(withPage);
	await waitFor(() => expect(result.current.canSubmit).toBe(true));
	await act(async () => {
		await result.current.submit(InputModeDTO.steer, queued.content, [service]);
		await result.current.submit(InputModeDTO.steer, queued.content, [service]);
		await result.current.submit(InputModeDTO.steer, queued.content, [other]);
	});
	expect(requests[1]).toStrictEqual(requests[0]);
	expect(requests[2].inputId).not.toBe(requests[0].inputId);
	expect(requests[0].context).toStrictEqual({ mentions: [service] });
	expect(requests[2].context).toStrictEqual({ mentions: [other] });
});

it('reuses a submission id after a lost response but not after a successful save', async () => {
	openChat();
	const ids: string[] = [];
	server.use(
		rest.get(inputs, (_, res, ctx) =>
			res(ctx.json({ items: [], activeExecutionId: 'run' })),
		),
		rest.post<CreateThreadInputV2DTO>(inputs, (req, res, ctx) => {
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
		await expect(
			result.current.submit(InputModeDTO.queue, queued.content),
		).resolves.toBe(false);
		await expect(
			result.current.submit(InputModeDTO.queue, queued.content),
		).resolves.toBe(true);
		await expect(
			result.current.submit(InputModeDTO.queue, queued.content),
		).resolves.toBe(true);
	});
	expect(ids[1]).toBe(ids[0]);
	expect(ids[2]).not.toBe(ids[1]);
});

it('keeps the queue visible while a stopped run settles and removes the held revision', async () => {
	openChat();
	const closing = holdResponse();
	let stopped = false;
	let removed: string | null = null;
	const held: ThreadInputDTO = {
		...queued,
		status: InputStatusDTO.held,
		revision: 2,
	};
	server.use(
		rest.post(`${base}${AI_API_PATH}/cancel`, (_, res, ctx) =>
			res(ctx.json({ executionId: 'run', state: 'canceled' })),
		),
		rest.get(thread, async (_, res, ctx) => {
			await closing.held;
			stopped = true;
			return res(
				ctx.json({ threadId: 'chat', activeExecutionId: null, messages: [] }),
			);
		}),
		rest.get(inputs, (_, res, ctx) => {
			const items = stopped ? [held] : [queued];
			return res(
				ctx.json({
					items: removed ? [] : items,
					activeExecutionId: stopped ? null : 'run',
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
	const follow = renderHook(useSendFollowUp, { wrapper: TimezoneProvider });
	act(() => {
		useAIAssistantStore.getState().cancelStream('chat');
	});
	expect(result.current.items).toStrictEqual([queued]);
	expect(result.current.canSubmit).toBe(false);
	expect(follow.result.current.disabledReason).not.toBeNull();
	closing.release();
	await waitFor(() => expect(result.current.items).toStrictEqual([held]));
	await act(async () => {
		await expect(result.current.remove(held)).resolves.toBe(true);
	});
	expect(removed).toBe('2');
	await waitFor(() => expect(result.current.items).toStrictEqual([]));
});

it.each(['running', 'paused'])(
	'keeps a %s reply blocked through a reload until cancellation settles',
	async (phase) => {
		openChat(phase === 'running');
		const cancel = holdResponse();
		const received = holdResponse();
		const question = {
			executionId: 'run',
			clarificationId: 'question',
			message: 'Which region?',
		};
		let canceled = false;
		server.use(
			rest.get(thread, (_, res, ctx) =>
				res(
					ctx.json({
						threadId: 'chat',
						messages: [],
						pendingClarification: canceled ? null : question,
					}),
				),
			),
			rest.get(inputs, (_, res, ctx) =>
				res(
					ctx.json({
						items: canceled ? [{ ...queued, status: InputStatusDTO.held }] : [queued],
						activeExecutionId: canceled ? null : 'run',
					}),
				),
			),
			rest.post(`${base}${AI_API_PATH}/cancel`, async (_, res, ctx) => {
				received.release();
				await cancel.held;
				canceled = true;
				return res(ctx.json({ executionId: 'run', state: 'canceled' }));
			}),
		);
		if (phase === 'paused') {
			await useAIAssistantStore.getState().loadThread('chat');
		}
		const { result } = renderInputs();
		const follow = renderHook(useSendFollowUp, { wrapper: TimezoneProvider });
		await waitFor(() => expect(result.current.items).toStrictEqual([queued]));
		act(() => useAIAssistantStore.getState().cancelStream('chat'));
		try {
			await received.held;
			await act(async () => {
				await useAIAssistantStore.getState().loadThread('chat');
			});
			expect(follow.result.current.disabledReason).not.toBeNull();
		} finally {
			cancel.release();
		}
		await waitFor(() => expect(result.current.items[0]?.status).toBe('held'));
		expect(follow.result.current.disabledReason).toBeNull();
	},
);

it('reconciles a stop in another chat before a stale history request returns', async () => {
	openChat();
	const requested = holdResponse();
	const history = holdResponse();
	let canceled = false;
	server.use(
		rest.get(thread, async (_, res, ctx) => {
			const activeExecutionId = canceled ? null : 'run';
			if (activeExecutionId) {
				requested.release();
				await history.held;
			}
			return res(ctx.json({ threadId: 'chat', messages: [], activeExecutionId }));
		}),
		rest.post(`${base}${AI_API_PATH}/cancel`, (_, res, ctx) => {
			canceled = true;
			return res(ctx.json({ executionId: 'run', state: 'canceled' }));
		}),
	);

	const store = useAIAssistantStore.getState();
	const loading = store.loadThread('chat');
	await requested.held;
	store.cancelStream('chat');
	store.startNewConversation();
	try {
		await waitFor(() =>
			expect(useAIAssistantStore.getState().streams.chat).toBeUndefined(),
		);
	} finally {
		history.release();
		await loading;
	}
	expect(
		useAIAssistantStore.getState().conversations.chat.messages,
	).toStrictEqual([]);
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
	const item: ThreadInputDTO = { ...queued, status: InputStatusDTO.held };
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

it('puts a message typed on an idle chat behind the ones that wait', async () => {
	openChat(false);
	const held: ThreadInputDTO = { ...queued, status: InputStatusDTO.held };
	const requests: CreateThreadInputV2DTO[] = [];
	server.use(
		rest.get(inputs, (_, res, ctx) =>
			res(ctx.json({ items: [held], activeExecutionId: null })),
		),
		rest.post<CreateThreadInputV2DTO>(inputs, (req, res, ctx) => {
			requests.push(req.body);
			return res(ctx.json({ ...queued, inputId: req.body.inputId }));
		}),
		rest.get(thread, (_, res, ctx) =>
			res(ctx.json({ threadId: 'chat', messages: [] })),
		),
	);
	const { result } = renderInputs();
	const follow = renderHook(useSendFollowUp, { wrapper: TimezoneProvider });
	await waitFor(() => expect(result.current.canSubmit).toBe(true));

	await act(async () => {
		await expect(
			follow.result.current.sendFollowUp('Then check traces'),
		).resolves.toBe(true);
	});

	expect(requests).toStrictEqual([
		expect.objectContaining({
			executionId: 'run',
			mode: InputModeDTO.queue,
			content: 'Then check traces',
		}),
	]);
});

it('never sends a suggested reply past the queue while another one saves', async () => {
	openChat(false);
	const sendMessage = jest.fn() as jest.MockedFunction<
		ReturnType<typeof useAIAssistantStore.getState>['sendMessage']
	>;
	useAIAssistantStore.setState({ sendMessage });
	const { held, release } = holdResponse();
	server.use(
		rest.get(inputs, (_, res, ctx) =>
			res(ctx.json({ items: [queued], activeExecutionId: null })),
		),
		rest.post(inputs, async (_, res, ctx) => {
			await held;
			return res(ctx.json(queued));
		}),
		rest.get(thread, (_, res, ctx) =>
			res(ctx.json({ threadId: 'chat', messages: [] })),
		),
	);
	const { result } = renderInputs();
	const follow = renderHook(useSendFollowUp, { wrapper: TimezoneProvider });
	await waitFor(() => expect(result.current.canSubmit).toBe(true));

	let first: Promise<boolean> | undefined;
	act(() => {
		first = follow.result.current.sendFollowUp('Check traces');
	});
	await waitFor(() => expect(result.current.isSaving).toBe(true));
	await act(async () => {
		await expect(follow.result.current.sendFollowUp('Check logs')).resolves.toBe(
			false,
		);
	});
	release();
	await act(async () => {
		await expect(first).resolves.toBe(true);
	});

	expect(sendMessage).not.toHaveBeenCalled();
});

it('reads the queue before the thread, then keeps queueing after a failed read', async () => {
	openChat(false);
	const held: ThreadInputDTO = { ...queued, status: InputStatusDTO.held };
	const calls: string[] = [];
	server.use(
		rest.get(inputs, (_, res, ctx) => {
			calls.push('inputs');
			return calls.length === 1
				? res(ctx.json({ items: [held], activeExecutionId: null }))
				: res(ctx.status(500));
		}),
		rest.post(inputs, (_, res, ctx) => {
			calls.push('save');
			return res(ctx.json(queued));
		}),
	);
	const loadThread = jest.fn() as jest.MockedFunction<
		ReturnType<typeof useAIAssistantStore.getState>['loadThread']
	>;
	loadThread.mockImplementation(async () => {
		calls.push('thread');
	});
	useAIAssistantStore.setState({ loadThread });
	const { result } = renderInputs();
	await waitFor(() => expect(result.current.canSubmit).toBe(true));

	await act(async () => {
		await result.current.submit(InputModeDTO.queue, 'Then check traces');
	});

	expect(calls).toStrictEqual(['inputs', 'save', 'inputs', 'thread']);
	expect(result.current.items).toStrictEqual([held]);
	expect(result.current.canSubmit).toBe(true);
});

it('sends directly on an idle chat when nothing waits', async () => {
	openChat(false);
	const ignored: ThreadInputDTO = {
		...queued,
		mode: InputModeDTO.steer,
		status: InputStatusDTO.ignored,
	};
	server.use(
		rest.get(inputs, (_, res, ctx) =>
			res(ctx.json({ items: [ignored], activeExecutionId: null })),
		),
	);
	const { result } = renderInputs();
	await waitFor(() => expect(result.current.items).toStrictEqual([ignored]));

	expect(result.current.canSubmit).toBe(false);
});

it('follows the next waiting message once the server starts it after an interrupt', async () => {
	openChat(false);
	const held: ThreadInputDTO = { ...queued, status: InputStatusDTO.held };
	let reads = 0;
	server.use(
		rest.get(inputs, (_, res, ctx) => {
			reads += 1;
			return res(
				ctx.json(
					reads === 1
						? { items: [held], activeExecutionId: null }
						: { items: [], activeExecutionId: 'next' },
				),
			);
		}),
	);
	const loadThread = jest.fn() as jest.MockedFunction<
		ReturnType<typeof useAIAssistantStore.getState>['loadThread']
	>;
	useAIAssistantStore.setState({ loadThread });
	jest.useFakeTimers();
	try {
		const { result } = renderInputs();
		await waitFor(() => expect(result.current.items).toStrictEqual([held]));
		await act(async () => {
			jest.advanceTimersByTime(1000);
		});
		await waitFor(() =>
			expect(loadThread).toHaveBeenCalledWith('chat', { background: true }),
		);
	} finally {
		jest.useRealTimers();
	}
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
					input: {
						...queued,
						mode: InputModeDTO.steer,
						status: InputStatusDTO.accepted,
					},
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
				res(ctx.json({ executionId: 'first', state: 'canceled' })),
			),
			rest.get(thread, (_, res, ctx) =>
				res(
					ctx.json({
						threadId: 'chat',
						activeExecutionId: null,
						messages: [{ messageId: 'question', role: 'user', content: 'first' }],
					}),
				),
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
		const first = sendMessage('first', { timeContext: TIME });
		await started.held;
		cancelStream('chat');
		await waitFor(() =>
			expect(useAIAssistantStore.getState().streams.chat).toBeUndefined(),
		);
		const next = sendMessage('second', { timeContext: TIME });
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

it('queues after a replay gap and reconciles the saved reply when the run ends', async () => {
	openChat(false);
	let activeExecutionId: string | null = 'run';
	const requests: CreateThreadInputV2DTO[] = [];
	server.use(
		rest.get(thread, (_, res, ctx) =>
			res(
				ctx.json({
					threadId: 'chat',
					activeExecutionId,
					messages: activeExecutionId
						? []
						: [{ messageId: 'reply', role: 'assistant', content: 'Saved response' }],
				}),
			),
		),
		rest.get(inputs, (_, res, ctx) =>
			res(ctx.json({ items: [], activeExecutionId })),
		),
		rest.post<CreateThreadInputV2DTO>(inputs, (req, res, ctx) => {
			requests.push(req.body);
			activeExecutionId = null;
			return res(ctx.json({ ...queued, inputId: req.body.inputId }));
		}),
	);
	jest
		.spyOn(chat, 'streamEvents')
		.mockImplementation(
			async function* events(id): AsyncGenerator<chat.SSEEvent> {
				yield {
					type: 'error',
					executionId: id,
					error: {
						code: ErrorCodeDTO.replay_unavailable,
						message: 'Replay unavailable',
					},
					retryAction: RetryActionDTO.none,
				};
			},
		);
	await useAIAssistantStore.getState().loadThread('chat');
	const { result } = renderInputs();
	await waitFor(() => expect(result.current.canSubmit).toBe(true));

	await act(async () => {
		await result.current.submit(InputModeDTO.queue, queued.content);
	});

	expect(requests).toMatchObject([
		{ executionId: 'run', mode: InputModeDTO.queue, content: queued.content },
	]);
	await waitFor(() =>
		expect(
			useAIAssistantStore.getState().conversations.chat.messages,
		).toMatchObject([{ content: 'Saved response' }]),
	);
	expect(useAIAssistantStore.getState().streams.chat).toBeUndefined();
});

it('rejoins a missed handoff and releases the composer when the new run fails', async () => {
	openChat(false);
	server.use(
		rest.get(inputs, (_, res, ctx) =>
			res(ctx.json({ items: [], activeExecutionId: 'next' })),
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

it('keeps following a queued turn when another history load spans the handoff', async () => {
	openChat(false);
	const requested = holdResponse();
	const history = holdResponse();
	const incoming = holdResponse();
	const finished = holdResponse();
	const item: ThreadInputDTO = {
		...queued,
		mode: InputModeDTO.steer,
		status: InputStatusDTO.sending,
	};
	let run = 'run';
	server.use(
		rest.get(inputs, (_, res, ctx) =>
			res(ctx.json({ items: [item], activeExecutionId: run })),
		),
		rest.get(thread, async (_, res, ctx) => {
			const activeExecutionId = run;
			if (activeExecutionId === 'run' && item.status === InputStatusDTO.accepted) {
				requested.release();
				await history.held;
			}
			return res(
				ctx.json({
					threadId: 'chat',
					activeExecutionId,
					messages:
						activeExecutionId === 'next'
							? [{ messageId: 'queued', role: 'user', content: 'Compare' }]
							: [],
				}),
			);
		}),
	);
	jest
		.spyOn(chat, 'streamEvents')
		.mockImplementation(
			async function* events(id): AsyncGenerator<chat.SSEEvent> {
				if (id === 'run') {
					await incoming.held;
					const stale = { ...item };
					item.status = InputStatusDTO.accepted;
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
	const store = useAIAssistantStore.getState();
	const opening = store.loadThread('chat');
	const { result, unmount } = renderInputs();
	await waitFor(() => expect(result.current.canSubmit).toBe(true));
	await act(async () => incoming.release());
	await waitFor(() => expect(result.current.items[0].status).toBe('accepted'));

	unmount();
	const refresh = store.loadThread('chat');
	await requested.held;
	store.setActiveConversation('other');
	finished.release();
	await opening;
	history.release();
	await refresh;

	await waitFor(() => {
		const { messages } = useAIAssistantStore.getState().conversations.chat;
		expect(messages.map((m) => m.content)).toStrictEqual(['Compare', 'Compared']);
	});
	expect(useAIAssistantStore.getState().activeConversationId).toBe('other');
});
