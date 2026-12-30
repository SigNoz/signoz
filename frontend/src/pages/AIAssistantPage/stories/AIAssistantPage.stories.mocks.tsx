/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import {
	type CreateThreadInputV2DTO,
	InputModeDTO,
	InputStatusDTO,
	type ThreadInputDTO,
	type ThreadInputsDTO,
} from '@signozhq/noz-client';
import { AI_API_PATH, setAIBackendUrl } from 'api/AIAPIInstance';
import ROUTES from 'constants/routes';
import { useAIAssistantStore } from 'container/AIAssistant/store/useAIAssistantStore';
import type { ConversationStreamState } from 'container/AIAssistant/types';
import { rest, type RequestHandler } from 'msw';

import {
	choiceControl,
	countControl,
	multiChoiceControl,
	toggleControl,
} from '@/storybook/controls/controls';
import { defineStoryMocks } from '@/storybook/controls/defineStoryMocks';
import { globalConfigResponse } from '@/storybook/msw/__story_mockdata__/appShell';
import { dashboardsForUserResponse } from '@/storybook/msw/__story_mockdata__/dashboards';
import type { MockResolver, MockResponse } from '@/storybook/msw/types';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import {
	AGENT_STATES,
	type AgentState,
	answeredBlocks,
	APPROVAL_KINDS,
	type ApprovalKind,
	chipsResponse,
	CHECKOUT_MENTIONS,
	EXECUTION_ID,
	executionEvents,
	newConversation,
	NEW_THREAD_ID,
	openConversation,
	THREAD_ID,
	streamingState,
	summarizingMidReplyState,
	summarizingState,
	thinkingState,
	THREAD_PARTS,
	type ThreadPart,
	threadDetailResponse,
	threadListResponse,
	replyEvents,
} from './__story_mockdata__/aiAssistant';
import {
	createQueueServer,
	MAX_QUEUED,
	QUEUED_MESSAGES,
	type QueueServer,
} from './__story_mockdata__/aiAssistantQueue';

const THREAD = 'AI assistant · thread';
const AGENT = 'AI assistant · agent';
const CONVERSATIONS = 'AI assistant · conversations';

/**
 * The assistant talks to its own backend, whose host comes from the global
 * config rather than being the SigNoz API. Pointing it at the same origin is
 * what puts its calls in front of the story's handlers.
 */
const AI_BACKEND_URL = 'http://localhost';

/** The analysis thread, without the turns that carry an interactive block. */
const ANALYSIS: ThreadPart[] = [
	'contexts',
	'prose',
	'table',
	'code',
	'activity',
	'one-step',
	'actions',
	'voted',
];

/** Suggestions the `@` picker offers under Dashboards. */
// More than the 8 mentions a message carries, so the picker can reach its limit.
const CONTEXT_DASHBOARDS = [
	'Checkout overview',
	'Payments upstream',
	'Ingestion health',
	'Cart latency',
	'Search errors',
	'Kafka lag',
	'Database pool',
	'Edge traffic',
	'Billing jobs',
];

/**
 * `useIsAIAssistantEnabled` pushes the assistant's host into the axios instance
 * during render, and pushes `null` for as long as the global config query is in
 * flight. Every call that leaves in that window goes out against an empty base
 * and lands on the page's own origin, so each endpoint answers on both paths
 * rather than the story showing the 404 the app puts there. Reported as an app
 * bug.
 */
const onBothBases = (
	method: 'get' | 'post' | 'patch' | 'delete',
	path: string,
	resolver: MockResolver,
): RequestHandler[] => [
	rest[method](`${AI_BACKEND_URL}${AI_API_PATH}${path}`, resolver),
	rest[method](path, resolver),
];

const STREAMS: Partial<Record<AgentState, () => ConversationStreamState>> = {
	thinking: thinkingState,
	streaming: streamingState,
	summarizing: summarizingState,
	'summarizing-mid-reply': summarizingMidReplyState,
};

const ok: MockResolver = (_req, res, ctx) => res(ctx.status(200), ctx.json({}));

const startedExecution: MockResolver = (_req, res, ctx) =>
	res(ctx.status(200), ctx.json({ executionId: EXECUTION_ID }));

/** Long enough to see each queued message running before the next one starts. */
const REPLY_MS = 1_000;

const delay = (ms: number): Promise<void> =>
	new Promise((resolve) => {
		setTimeout(resolve, ms);
	});

const INPUT_STATES = [
	'queued',
	'sending',
	'accepted',
	'ignored',
	'held',
	'failed',
] as const satisfies readonly `${InputStatusDTO}`[];
type InputState = (typeof INPUT_STATES)[number];

const INPUT_WRITES = ['saved', 'queue-full', 'conflict'] as const;
type InputWrite = (typeof INPUT_WRITES)[number];
// The server's error code for each save outcome; null saves.
const INPUT_WRITE_ERRORS: Record<InputWrite, string | null> = {
	saved: null,
	'queue-full': 'input_limit',
	conflict: 'input_conflict',
};

const ACCEPTED = {
	inputId: 'accepted',
	mentions: CHECKOUT_MENTIONS,
	content: 'Focus on checkout requests.',
};

// A seeded stream has no open connection to deliver the input_status event.
const withSteering = (
	stream: ConversationStreamState,
	{
		inputId,
		content,
		mentions,
	}: Pick<ThreadInputDTO, 'inputId' | 'content' | 'mentions'>,
	at = stream.streamingEvents.length,
): ConversationStreamState => ({
	...stream,
	streamingEvents: [
		...stream.streamingEvents.slice(0, at),
		{ kind: 'steering', inputId, content, mentions },
		...stream.streamingEvents.slice(at),
	],
});

const seededInputs = (
	states: readonly InputState[],
	queueLength: number,
): ThreadInputDTO[] => {
	const messages: Record<Exclude<InputState, 'queued'>, string> = {
		sending: 'Check the payments service first.',
		accepted: ACCEPTED.content,
		ignored: 'Use the last 15 minutes.',
		held: 'Show the slowest traces.',
		failed: 'Group the errors by tenant.',
	};
	return states.flatMap((status): ThreadInputDTO[] => {
		if (status === 'queued') {
			return QUEUED_MESSAGES.slice(0, queueLength).map((content, index) => ({
				inputId: index ? `queued-${index + 1}` : 'queued',
				executionId: EXECUTION_ID,
				mode: InputModeDTO.queue,
				status: InputStatusDTO.queued,
				content,
				revision: 1,
			}));
		}
		return [
			{
				inputId: status,
				executionId: EXECUTION_ID,
				mode: status === 'held' ? InputModeDTO.queue : InputModeDTO.steer,
				status: InputStatusDTO[status],
				content: messages[status],
				...(status === 'accepted' && { mentions: ACCEPTED.mentions }),
				...(status === 'ignored' && { mentions: [CHECKOUT_MENTIONS[1]] }),
				revision: 1,
			},
		];
	});
};

const inputHandlers = (
	server: QueueServer,
	response: MockResponse,
	write: InputWrite,
): RequestHandler[] => {
	const collection = '/threads/:threadId/inputs';
	const item = `${collection}/:inputId`;
	const code = INPUT_WRITE_ERRORS[write];
	// A full queue rejects only new messages; a conflict rejects changes to saved ones.
	const rejects = (isCreate: boolean): boolean =>
		code !== null && isCreate === (write === 'queue-full');
	const { items } = server;
	return [
		...onBothBases(
			'get',
			collection,
			response.json((req): ThreadInputsDTO => {
				const isSeeded = req.params.threadId === THREAD_ID;
				return {
					items: isSeeded ? [...items.values()] : [],
					activeExecutionId: isSeeded ? server.activeExecutionId : null,
				};
			}),
		),
		...onBothBases('post', collection, async (req, res, ctx) => {
			// On an idle thread the oldest message starts, which frees a slot.
			if (rejects(true) && server.activeExecutionId) {
				return res(ctx.status(409), ctx.json({ error: { code } }));
			}
			const { inputId, executionId, mode, content, context } =
				await req.json<CreateThreadInputV2DTO>();
			const mentions = context?.mentions;
			const input: ThreadInputDTO = {
				inputId,
				executionId,
				mode,
				content,
				...(mentions?.length && { mentions }),
				status:
					mode === InputModeDTO.steer
						? InputStatusDTO.accepted
						: InputStatusDTO.queued,
				revision: 1,
			};
			const threadId = String(req.params.threadId);
			if (mode === InputModeDTO.steer && !items.has(inputId)) {
				useAIAssistantStore.setState(({ streams }) => {
					const stream = streams[threadId];
					if (stream?.executionId === executionId) {
						streams[threadId] = withSteering(stream, input);
					}
				});
			}
			items.set(inputId, input);
			if (mode === InputModeDTO.queue && !server.activeExecutionId) {
				server.resume();
			}
			return res(ctx.json(input));
		}),
		...onBothBases('patch', item, async (req, res, ctx) => {
			if (rejects(false)) {
				return res(ctx.status(409), ctx.json({ error: { code } }));
			}
			const input = items.get(String(req.params.inputId));
			if (!input) {
				return res(ctx.status(404));
			}
			const { content } = await req.json<Pick<ThreadInputDTO, 'content'>>();
			const next = { ...input, content, revision: input.revision + 1 };
			items.set(next.inputId, next);
			return res(ctx.json(next));
		}),
		...onBothBases('delete', item, (req, res, ctx) => {
			const inputId = String(req.params.inputId);
			const input = items.get(inputId);
			items.delete(inputId);
			return res(
				ctx.json({
					...input,
					status:
						input?.status === InputStatusDTO.accepted
							? InputStatusDTO.dismissed
							: InputStatusDTO.canceled,
				}),
			);
		}),
		...onBothBases('post', `${item}/send`, (req, res, ctx) => {
			const input = items.get(String(req.params.inputId));
			if (!input) {
				return res(ctx.status(404));
			}
			return res(ctx.json({ executionId: server.start(input) }));
		}),
	];
};

export const aiAssistantMocks = defineStoryMocks({
	controls: {
		conversation: toggleControl('Open conversation', {
			group: THREAD,
			description:
				'Off is the empty thread a first visit lands on, with the suggested prompts instead of an exchange.',
			value: true,
		}),
		contents: multiChoiceControl<ThreadPart>('Thread contents', {
			group: THREAD,
			description:
				'What the open thread holds. Each interactive block arrives as its own turn, `contexts` are the picks the opening question was sent with, `one-step` is the last answer working in a single step, and `voted` is a rating already on it.',
			options: THREAD_PARTS,
			value: ANALYSIS,
		}),
		answered: toggleControl('Interactive blocks answered', {
			group: THREAD,
			description:
				'The question, confirm and action blocks after the user has picked. The choice lives in the store, keyed by message, so it survives a remount.',
			value: false,
		}),
		agent: choiceControl<AgentState>('Agent', {
			group: AGENT,
			description:
				'Queue or steer while Noz replies. Interrupted shows a correction received before the first text. The `summarizing` pair is a reply paused while earlier messages are summarized. Answer a pending approval or question first.',
			options: AGENT_STATES,
			value: 'idle',
		}),
		followUps: multiChoiceControl<InputState>('Follow-ups', {
			group: AGENT,
			description:
				'Accepted instructions appear in a running reply. For a saved reply, select steering under Thread contents.',
			options: INPUT_STATES,
			value: [],
		}),
		queueLength: countControl('Messages in the queue', {
			group: AGENT,
			description:
				'How many messages wait while Follow-ups includes `queued`. Interrupt puts them on hold; the next message you send runs them one by one, oldest first.',
			value: 1,
			max: MAX_QUEUED,
		}),
		inputWrites: choiceControl<InputWrite>('Follow-up saves', {
			group: AGENT,
			description:
				'How the server answers a follow-up save. `queue-full` rejects a new message at the limit; `conflict` rejects an edit to a message that changed since it was opened.',
			options: INPUT_WRITES,
			value: 'saved',
		}),
		approval: choiceControl<ApprovalKind>('Approval', {
			group: AGENT,
			description:
				'What the pending approval asks for. A delete has nothing to compare, so its summary sits beside the buttons; `connector_write` runs a tool on an external connector. Shows while the agent is awaiting approval.',
			options: APPROVAL_KINDS,
			value: 'modify',
		}),
		history: countControl('Past conversations', {
			group: CONVERSATIONS,
			description:
				'Threads the sidebar lists, the first being the open one, so an open conversation holds the count at one. Their ages spread across every date group.',
			value: 6,
			max: 12,
		}),
		archived: countControl('Archived conversations', {
			group: CONVERSATIONS,
			description: 'Threads under the archived group at the foot of the sidebar.',
			value: 2,
			max: 6,
		}),
	},
	handlers: (values, response) => {
		// Each render owns its queue, so a story always starts from its own args.
		const server = createQueueServer(
			seededInputs(values.followUps, values.queueLength),
			values.conversation && STREAMS[values.agent] ? EXECUTION_ID : null,
		);
		return [
			...inputHandlers(server, response, values.inputWrites),
			rest.get('http://localhost/api/v1/global/config', (_req, res, ctx) =>
				res(
					ctx.json({
						...globalConfigResponse,
						data: {
							...globalConfigResponse.data,
							ai_assistant_url: AI_BACKEND_URL,
						},
					}),
				),
			),

			...onBothBases(
				'get',
				'/threads',
				response.json((req) =>
					req.url.searchParams.get('archived') === 'true'
						? threadListResponse(values.archived, true)
						: // A thread the sidebar does not list is one the server does not
							// know, and the store drops those, so an open conversation is
							// always the first row.
							threadListResponse(
								values.conversation ? Math.max(1, values.history) : values.history,
								false,
							),
				),
			),
			...onBothBases(
				'get',
				'/threads/:threadId',
				// Each thread answers as itself, so opening another one keeps its id and title.
				response.json((req) => {
					const threadId = String(req.params.threadId);
					const listed = threadListResponse(
						Math.max(1, values.history),
						false,
					).threads.find((thread) => thread.threadId === threadId);
					return {
						...threadDetailResponse(
							values.contents,
							values.agent,
							values.approval,
							threadId === THREAD_ID ? server.turns : [],
						),
						// The seeded reply lives in the store; reconnecting would overwrite it.
						activeExecutionId:
							threadId === THREAD_ID && server.activeExecutionId !== EXECUTION_ID
								? server.activeExecutionId
								: null,
						threadId,
						...(listed ? { title: listed.title } : {}),
					};
				}),
			),
			...onBothBases(
				'get',
				'/empty-state/chips',
				response.json(() => chipsResponse()),
			),

			// Everything the user can set off from the page. They answer plainly rather
			// than through `response`, so a click still lands while the Data control
			// holds the page's own endpoints on loading or error.
			// The first send of a new conversation mints a thread, and the page puts the
			// id it gets back in the pathname: the overlay reports that as a navigation
			// the story cannot follow, with the answer still streaming underneath.
			...onBothBases('post', '/threads', (_req, res, ctx) =>
				res(ctx.status(200), ctx.json({ threadId: THREAD_ID })),
			),
			...onBothBases('patch', '/threads/:threadId', ok),
			...onBothBases('post', '/threads/:threadId/messages', startedExecution),
			...onBothBases('post', '/messages/:messageId/regenerate', startedExecution),
			...onBothBases('post', '/messages/:messageId/feedback', ok),
			...onBothBases('post', '/approve', startedExecution),
			...onBothBases('post', '/clarify', startedExecution),
			...onBothBases('post', '/reject', ok),
			...onBothBases('post', '/cancel', (_req, res, ctx) => {
				server.stop();
				return res(ctx.status(200), ctx.json({}));
			}),
			...onBothBases('post', '/undo', ok),
			...onBothBases('post', '/revert', ok),
			...onBothBases('post', '/restore', ok),
			...onBothBases(
				'get',
				'/executions/:executionId/events',
				async (req, res, ctx) => {
					const executionId = String(req.params.executionId);
					if (executionId === server.activeExecutionId) {
						await delay(REPLY_MS);
					}
					const reply = server.finish(executionId);
					return res(
						ctx.status(200),
						ctx.set('Content-Type', 'text/event-stream'),
						ctx.body(reply ? replyEvents(reply) : executionEvents()),
					);
				},
			),

			// The composer's `@` picker. Alert rules and services are answered by the
			// shared handlers already; the dashboard list is not.
			rest.get(
				'http://localhost/api/v2/users/me/dashboards',
				response.json(() => dashboardsForUserResponse(CONTEXT_DASHBOARDS)),
			),
		];
	},
	config: (values) => ({
		// The bare `/ai-assistant` always rewrites itself to the thread it opens,
		// so a story starts on the thread rather than on the redirect.
		route: ROUTES.AI_ASSISTANT.replace(
			':conversationId',
			values.conversation ? THREAD_ID : NEW_THREAD_ID,
		),
	}),
	effect: (values) => {
		// The layout fetches the thread list in its mount effect, before the global
		// config query it takes the assistant's host from has answered, so the
		// first call would go out against an empty base. Setting it here is what
		// the config response does, one render earlier.
		setAIBackendUrl(AI_BACKEND_URL);

		// The store is a zustand singleton and persists the answered blocks and the
		// active thread, so a story's state is put there before the tree mounts
		// rather than inherited from whichever story ran last.
		const conversation = values.conversation
			? openConversation()
			: newConversation();
		let stream = values.conversation ? STREAMS[values.agent]?.() : undefined;
		if (stream && values.followUps.includes('accepted')) {
			// Noz starts counting checkout calls in response to this instruction.
			const reply = stream.streamingEvents.findIndex(
				(event) => event.kind === 'text',
			);
			stream = withSteering(stream, ACCEPTED, reply + 1);
		}

		useAIAssistantStore.setState({
			conversations: { [conversation.id]: conversation },
			activeConversationId: conversation.id,
			loadingThreadIds: [],
			isLoadingThreads: false,
			answeredBlocks: values.answered ? answeredBlocks() : {},
			// A stream is client state with no response behind it: the events the
			// reducer folds into it only exist while the SSE connection is open.
			streams: stream
				? { [conversation.id]: { ...stream, executionId: EXECUTION_ID } }
				: {},
		});
	},
});

export type AIAssistantArgs = PageStoryArgs<typeof aiAssistantMocks>;

/** The thread and the sidebar both come from endpoints the State control holds. */
const loads = (args: AIAssistantArgs): boolean => args.dataState === 'loaded';

/** Whether the open thread's messages render. */
export const showsThread = (args: AIAssistantArgs): boolean =>
	loads(args) && args.conversation;

/** The interrupt menu is available only during a live reply. */
export const showsRunningThread = (args: AIAssistantArgs): boolean =>
	showsThread(args) && Boolean(STREAMS[args.agent]);

/** The messages waiting in the queue, oldest first. */
export const queuedMessages = (args: AIAssistantArgs): readonly string[] =>
	showsThread(args) && args.followUps.includes('queued')
		? QUEUED_MESSAGES.slice(0, args.queueLength)
		: [];

/** Whether the sidebar lists a conversation row, with its actions menu. */
export const listsConversations = (args: AIAssistantArgs): boolean =>
	loads(args) && (args.conversation || args.history > 0);

/** Whether the composer takes input: only a thread still loading locks it. */
export const composerFree = (args: AIAssistantArgs): boolean => loads(args);

/**
 * An action chip's tooltip is the one text on the page the backend writes, and
 * the thread fixture keeps it to a line. This answers with the same turns and a
 * chip whose tooltip runs long, so the Thread contents, Interactive blocks
 * answered and Agent controls do not reach the story that uses it. Both bases
 * are covered because the assistant's host is empty while the global config
 * query is in flight, as `onBothBases` above explains.
 */
const LONG_ACTION_TOOLTIP =
	'Opens the logs explorer on payment.svc.cluster.local:8080, filtered to the 429s it answered between 14:00 and 15:00, with the retry attempt and the upstream quota window already on the table.';

export const longActionTooltipHandlers: RequestHandler[] = onBothBases(
	'get',
	'/threads/:threadId',
	(_req, res, ctx) => {
		const thread = threadDetailResponse(aiAssistantMocks.args.contents, 'idle');

		return res(
			ctx.status(200),
			ctx.json({
				...thread,
				messages: thread.messages?.map((message) => ({
					...message,
					actions: message.actions?.map((action) =>
						action.tooltip ? { ...action, tooltip: LONG_ACTION_TOOLTIP } : action,
					),
				})),
			}),
		);
	},
);
