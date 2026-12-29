/* eslint-disable sonarjs/cognitive-complexity */
import { v4 as uuidv4 } from 'uuid';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';

import type {
	MessageActionDTO,
	MessageSummaryV2DTOBlocksAnyOfItem,
} from '@signozhq/noz-client';
import {
	CompactionStatusDTO,
	ErrorCodeDTO,
	ExecutionStateDTO,
	InputModeDTO,
	InputStatusDTO,
	RetryActionDTO,
} from '@signozhq/noz-client';

import {
	approveExecution,
	cancelExecution,
	clarifyExecution,
	createThread,
	getThreadDetail,
	listThreads,
	MessageSummary,
	regenerateMessage,
	rejectExecution,
	sendMessage as sendMessageToThread,
	streamEvents,
	submitFeedback,
	ThreadSummary,
	updateThread,
} from '../../../api/ai-assistant/chat';
import {
	Conversation,
	ConversationStreamState,
	FeedbackRating,
	Message,
	MessageBlock,
	MessageRole,
	SendMessageOptions,
} from '../types';
import { STREAM_STOPPING } from '../constants';
import { parseMentions } from '../utils/parseMentions';
import { reportAssistantError } from '../utils/reportAssistantError';
import {
	resolveAssistantError,
	type AssistantErrorResolution,
} from '../utils/resolveAssistantError';
import { moveDraft } from './useAIAssistantDraftsStore';

// ---------------------------------------------------------------------------
// Types used by module-level helpers
// ---------------------------------------------------------------------------

type StoreSetter = (fn: (s: AIAssistantStore) => void) => void;
type StoreGetter = () => AIAssistantStore;

interface SSEStreamCtx {
	conversationId: string;
	set: StoreSetter;
	signal: AbortSignal;
}

// ---------------------------------------------------------------------------
// Per-conversation AbortControllers
// ---------------------------------------------------------------------------

/** Tracks a run across its initial request, SSE reads and retry delays. */
const streamControllers = new Map<string, AbortController>();

/** Writes the text a live run has buffered for its next frame. */
const streamTextFlushes = new Map<string, () => void>();

// A POST before /cancel settles can get a 409 and reconnect to the stopped execution.
const pendingCancellations = new Map<string, Promise<boolean>>();

/** Threads whose last /cancel failed, so the stopped execution may still be running. */
const unstoppedThreads = new Set<string>();

/**
 * Per-conversation retry thunks for the most recent failed turn. Populated by
 * `finalizeStreamingError` when the error is manually retryable; consumed by
 * the `retryAssistantMessage` action when the user clicks Retry. Transient
 * (not persisted) — it shares the in-memory lifetime of the error bubble it
 * backs, so a page reload drops both together.
 */
const retryRegistry = new Map<string, () => Promise<void>>();

function abortStream(conversationId: string): void {
	const ctrl = streamControllers.get(conversationId);
	if (ctrl) {
		ctrl.abort();
		streamControllers.delete(conversationId);
	}
}

function newStreamController(conversationId: string): AbortController {
	abortStream(conversationId);
	const ctrl = new AbortController();
	streamControllers.set(conversationId, ctrl);
	return ctrl;
}

function releaseStreamController(
	conversationId: string,
	ctrl: AbortController,
): void {
	if (streamControllers.get(conversationId) === ctrl) {
		streamControllers.delete(conversationId);
	}
}

/** Ends a stopped or replaced run the way callers already treat a cancel. */
function throwIfAborted(signal: AbortSignal): void {
	if (signal.aborted) {
		throw new DOMException('The stream was stopped.', 'AbortError');
	}
}

async function createThreadForSend(conversationId: string): Promise<string> {
	const ctrl = newStreamController(conversationId);
	let threadId: string;
	try {
		threadId = await createThread(ctrl.signal);
	} catch (err) {
		throwIfAborted(ctrl.signal);
		throw err;
	} finally {
		releaseStreamController(conversationId, ctrl);
	}
	throwIfAborted(ctrl.signal);
	return threadId;
}

/** Resolves to whether the backend confirmed the stop. */
function requestCancel(
	conversationId: string,
	threadId: string,
): Promise<boolean> {
	const pending = pendingCancellations.get(conversationId);
	if (pending) {
		return pending;
	}
	// The next send waits for this, so a stalled request must not block the chat.
	const ctrl = new AbortController();
	const timeout = setTimeout(() => ctrl.abort(), 5000);
	const cancellation = cancelExecution(threadId, ctrl.signal)
		.then(() => {
			unstoppedThreads.delete(threadId);
			return true;
		})
		.catch((err: unknown) => {
			unstoppedThreads.add(threadId);
			reportAssistantError('cancelExecution', err);
			return false;
		})
		.finally(() => {
			clearTimeout(timeout);
			pendingCancellations.delete(conversationId);
		});
	pendingCancellations.set(conversationId, cancellation);
	return cancellation;
}

async function fetchAllThreadSummaries(
	archived: 'true' | 'false',
): Promise<ThreadSummary[]> {
	const allThreads: ThreadSummary[] = [];
	let cursor: string | null = null;
	do {
		// eslint-disable-next-line no-await-in-loop
		const page = await listThreads({
			archived,
			limit: 50,
			cursor,
			sort: 'updated_desc',
		});
		allThreads.push(...page.threads);
		cursor = page.hasMore ? (page.nextCursor ?? null) : null;
	} while (cursor);
	return allThreads;
}

function commitBufferedReply(
	state: AIAssistantStore,
	conversationId: string,
	outcome: 'complete' | 'interrupted' | 'failed',
): void {
	const conv = state.conversations[conversationId];
	const stream = state.streams[conversationId];
	if (!conv || !stream) {
		return;
	}

	const checkpoint = stream.replayCheckpoint;
	const receipts = stream.streamingEvents.filter(
		(event) => event.kind === 'steering',
	);
	const content = outcome === 'failed' ? '' : stream.streamingContent;
	// A replay can break after acknowledging corrections. Keep saved text and tools, too.
	const useSaved =
		outcome === 'failed' ||
		(outcome === 'interrupted' &&
			checkpoint?.blocks?.some(
				(block) =>
					block.type === 'steering' &&
					!receipts.some((event) => event.inputId === block.inputId),
			));
	if (checkpoint && (useSaved || (!content.trim() && !receipts.length))) {
		const added = receipts.filter(
			(event) =>
				!checkpoint.blocks?.some(
					(block) => block.type === 'steering' && block.inputId === event.inputId,
				),
		);
		if (added.length) {
			checkpoint.blocks ??= checkpoint.content
				? [{ type: 'text', content: checkpoint.content }]
				: [];
			checkpoint.blocks.push(...streamEventsToBlocks(added));
		}
		conv.messages.push(checkpoint);
		return;
	}
	if (!content.trim() && !receipts.length) {
		return;
	}

	const blocks = streamEventsToBlocks(
		outcome === 'failed' ? receipts : stream.streamingEvents,
	);
	conv.messages.push({
		id: stream.streamingMessageId ?? uuidv4(),
		executionId: stream.executionId,
		role: 'assistant',
		content,
		blocks: blocks.length > 0 ? blocks : undefined,
		actions:
			outcome === 'complete' ? (stream.streamingActions ?? undefined) : undefined,
		createdAt: Date.now(),
	});
	conv.updatedAt = Date.now();
	if (outcome === 'complete' && content.trim()) {
		dropUnreadReply(state, conversationId);
		state.unreadReplyIds.push(conversationId);
	}
}

/**
 * Keeps all text received before disconnecting. The backend execution keeps
 * running unless the caller also requests cancellation.
 */
function disconnectAndCommit(
	conversationId: string,
	set: StoreSetter,
	get: StoreGetter,
	waitForCancel = false,
): void {
	streamTextFlushes.get(conversationId)?.();
	abortStream(conversationId);

	if (get().streams[conversationId]) {
		set((s) => {
			commitBufferedReply(s, conversationId, 'interrupted');
			if (waitForCancel) {
				resetStreamingState(s, conversationId, STREAM_STOPPING);
			} else {
				delete s.streams[conversationId];
			}
		});
	}
}

// ---------------------------------------------------------------------------
// Module-level helpers
// ---------------------------------------------------------------------------

/**
 * Joins streamed text into one write per frame, so the reader never waits on
 * rendering. A hidden tab pauses frames, so text arriving there is written at
 * once, and the timer covers frames that stall.
 */
function createTextFrameBuffer(write: (text: string) => void): {
	append: (text: string) => void;
	flush: () => void;
	dispose: () => void;
} {
	let pending = '';
	let frame: number | null = null;
	let fallback: ReturnType<typeof setTimeout> | null = null;

	const flush = (): void => {
		if (frame !== null) {
			cancelAnimationFrame(frame);
			frame = null;
		}
		if (fallback !== null) {
			clearTimeout(fallback);
			fallback = null;
		}
		if (!pending) {
			return;
		}
		const text = pending;
		pending = '';
		write(text);
	};

	document.addEventListener('visibilitychange', flush);

	return {
		append: (text: string): void => {
			pending += text;
			if (document.visibilityState === 'hidden') {
				flush();
				return;
			}
			if (frame === null) {
				frame = requestAnimationFrame(flush);
				fallback = setTimeout(flush, 100);
			}
		},
		flush,
		dispose: (): void => {
			flush();
			document.removeEventListener('visibilitychange', flush);
		},
	};
}

/**
 * Appends one text chunk to a conversation's stream state.
 * Operates on the per-conversation ConversationStreamState.
 */
function appendTextToStream(
	stream: ConversationStreamState,
	messageId: string,
	chunk: string,
): void {
	if (!stream.streamingMessageId) {
		stream.streamingMessageId = messageId;
	}
	stream.streamingContent += chunk;
	const last = stream.streamingEvents[stream.streamingEvents.length - 1];
	if (last?.kind === 'text') {
		last.content += chunk;
	} else {
		stream.streamingEvents.push({ kind: 'text', content: chunk });
	}
}

/**
 * Creates a fresh stream entry for a conversation.
 */
function resetStreamingState(
	s: AIAssistantStore,
	conversationId: string,
	waiting?: typeof STREAM_STOPPING | typeof ErrorCodeDTO.replay_unavailable,
): void {
	const previous = waiting ? s.streams[conversationId] : undefined;
	s.streams[conversationId] = {
		isStreaming: true,
		executionId: waiting === STREAM_STOPPING ? undefined : previous?.executionId,
		streamingContent: '',
		streamingStatus: waiting ?? '',
		streamingEvents: [],
		streamingMessageId: null,
		streamingActions: null,
		pendingApproval: null,
		pendingClarification: null,
		startedAt: previous?.startedAt ?? Date.now(),
		isCompacting: false,
	};
}

/**
 * Marker thrown by `runStreamingLoop` when an SSE event reports
 * `invalid_token`. Callers that own an originating action (sendMessage /
 * approve / clarify / regenerate) catch this and re-issue that action via
 * `streamWithRetry`; the retry's first REST call will 401, at which point
 * the shared axios `interceptorRejected` rotates the access token and replays.
 */
class AuthExpiredError extends Error {
	constructor() {
		super('Access token expired during execution');
		this.name = 'AuthExpiredError';
	}
}

/** Capped silent re-attempts for backend-flagged transient (`auto`) errors. */
const MAX_AUTO_RETRIES = 2;
/** Backoff before each auto re-attempt, indexed by prior auto-retry count. */
const AUTO_RETRY_BACKOFF_MS = [500, 1500];

function delay(ms: number): Promise<void> {
	return new Promise((resolve) => {
		setTimeout(resolve, ms);
	});
}

/** True when the SSE error carries the backend's `retryAction: 'auto'` flag. */
function isAutoRetryableError(err: unknown): boolean {
	return (
		(err as { retryAction?: unknown } | undefined)?.retryAction ===
		RetryActionDTO.auto
	);
}

/**
 * Runs the originating action (e.g. sendMessage POST) and streams the
 * resulting execution, with two independent retry budgets:
 *
 *   • Auth — on `AuthExpiredError` (SSE `invalid_token`), re-issues `start`
 *     once. The retry's REST call 401s, the shared axios interceptor rotates
 *     the access token + replays, and the new SSE picks up the rotated token.
 *     Backend flags `invalid_token` as `manual`, so only a fresh execution helps.
 *   • Auto — on an SSE error the backend flagged `retryAction: 'auto'`
 *     (transient), silently re-issues `start` up to `MAX_AUTO_RETRIES` times
 *     with backoff. Once exhausted the error propagates so the caller can
 *     surface a manual Retry affordance.
 *
 * Both reset the stream state before re-attempting so a dead execution's
 * partial output isn't concatenated onto the retry.
 *
 * Once Stop or a newer run aborts this one, it throws `AbortError` instead of
 * retrying, failing or finalizing over the newer run's state.
 */
async function streamWithRetry(
	conversationId: string,
	start: (signal: AbortSignal) => Promise<string>,
	set: StoreSetter,
): Promise<void> {
	let authRetried = false;
	let autoRetries = 0;
	const ctrl = newStreamController(conversationId);

	try {
		const cancellation = pendingCancellations.get(conversationId);
		if (cancellation) {
			await cancellation;
			throwIfAborted(ctrl.signal);
		}
		for (;;) {
			try {
				// eslint-disable-next-line no-await-in-loop
				const executionId = await start(ctrl.signal);
				throwIfAborted(ctrl.signal);
				// eslint-disable-next-line no-await-in-loop
				await runStreamingLoop(executionId, {
					conversationId,
					set,
					signal: ctrl.signal,
				});
				return;
			} catch (err) {
				throwIfAborted(ctrl.signal);

				if (err instanceof AuthExpiredError && !authRetried) {
					authRetried = true;
				} else if (isAutoRetryableError(err) && autoRetries < MAX_AUTO_RETRIES) {
					// eslint-disable-next-line no-await-in-loop
					await delay(AUTO_RETRY_BACKOFF_MS[autoRetries] ?? 1500);
					throwIfAborted(ctrl.signal);
					autoRetries += 1;
				} else {
					if (isAutoRetryableError(err)) {
						// Auto-retry budget spent — present the failure as manually
						// retryable so the caller surfaces a Retry button rather than
						// silently giving up.
						(err as { retryAction?: RetryActionDTO }).retryAction =
							RetryActionDTO.manual;
					}
					throw err;
				}

				// Drop partial content/events from the failed attempt before retrying.
				set((s) => {
					commitBufferedReply(s, conversationId, 'failed');
					resetStreamingState(s, conversationId);
				});
			}
		}
	} finally {
		releaseStreamController(conversationId, ctrl);
	}
}

/**
 * Runs one SSE execution stream, updating the per-conversation stream state.
 *
 * Breaks early and sets pendingApproval / pendingClarification when the
 * agent needs user input before it can continue.
 *
 * On an `invalid_token` error event (e.g. MCP auth expired mid-execution),
 * throws `AuthExpiredError` so the caller can re-issue the originating
 * action via `streamWithRetry`. We don't refresh here ourselves — the
 * retry's REST call will 401 and the shared axios `interceptorRejected`
 * handles rotation + replay. Throws on any other `error` event — the
 * caller's catch block handles UI feedback.
 */
// eslint-disable-next-line sonarjs/cognitive-complexity
async function runStreamingLoop(
	executionId: string,
	ctx: SSEStreamCtx,
): Promise<void> {
	const { conversationId, set, signal } = ctx;

	set((s) => {
		const stream = s.streams[conversationId];
		if (stream) {
			// Both reload and Retry can rejoin a run. Replay replaces only that run's saved reply.
			const messages = s.conversations[conversationId]?.messages;
			const last = messages?.at(-1);
			stream.replayCheckpoint =
				last?.role === 'assistant' && last.executionId === executionId
					? messages.pop()
					: undefined;
			stream.executionId = executionId;
			delete stream.inputStatusEventId;
		}
	});

	let messageId = '';
	const text = createTextFrameBuffer((chunk) => {
		if (signal.aborted) {
			return;
		}
		set((s) => {
			const st = s.streams[conversationId];
			if (st) {
				appendTextToStream(st, messageId, chunk);
			}
		});
	});
	streamTextFlushes.set(conversationId, text.flush);

	try {
		for await (const event of streamEvents(executionId, signal)) {
			throwIfAborted(signal);

			// Text waits for the next frame; anything else lands after the text before it.
			if (event.type !== 'message' || event.messageId !== messageId) {
				text.flush();
			}

			if (event.type === 'input_status') {
				set((s) => {
					const stream = s.streams[conversationId];
					if (stream?.executionId !== event.executionId) {
						return;
					}
					stream.inputStatusEventId = event.eventId;
					const { mode, status, inputId, content } = event.input;
					if (
						mode === InputModeDTO.steer &&
						status === InputStatusDTO.accepted &&
						!stream.streamingEvents.some(
							(item) => item.kind === 'steering' && item.inputId === inputId,
						)
					) {
						const mentions = parseMentions(event.input.mentions);
						stream.streamingEvents.push({
							kind: 'steering',
							inputId,
							content,
							...(mentions && { mentions }),
						});
					}
				});
			} else if (event.type === 'status') {
				set((s) => {
					const st = s.streams[conversationId];
					if (st) {
						st.streamingStatus = event.state;
						st.isCompacting = event.compaction
							? event.compaction === CompactionStatusDTO.started
							: st.isCompacting && event.state === ExecutionStateDTO.running;
					}
				});
			} else if (event.type === 'message') {
				messageId = event.messageId;
				if (event.delta) {
					text.append(event.delta);
				}
				if (event.done) {
					text.flush();
					set((s) => {
						const st = s.streams[conversationId];
						if (st && event.actions && event.actions.length > 0) {
							// MessageActionEventDTO is structurally identical to MessageActionDTO.
							st.streamingActions = event.actions as MessageActionDTO[];
						}
					});
					// Don't break here — `message.done` marks the end of this
					// message, not the stream. A clarification/approval event may
					// follow in the same stream. The loop ends on the explicit
					// `done` event type (or `approval`/`clarification`, which
					// pause the stream).
				}
			} else if (event.type === 'thinking') {
				set((s) => {
					const st = s.streams[conversationId];
					if (!st) {
						return;
					}
					const last = st.streamingEvents[st.streamingEvents.length - 1];
					if (last?.kind === 'thinking') {
						last.content += event.content;
					} else {
						st.streamingEvents.push({
							kind: 'thinking',
							content: event.content,
						});
					}
				});
			} else if (event.type === 'tool_call') {
				set((s) => {
					const st = s.streams[conversationId];
					if (st) {
						st.streamingEvents.push({
							kind: 'tool',
							toolCall: {
								toolName: event.toolName,
								input: event.toolInput,
								done: false,
								displayText: event.displayText,
								iconKey: event.iconKey,
							},
						});
					}
				});
			} else if (event.type === 'tool_result') {
				set((s) => {
					const st = s.streams[conversationId];
					if (!st) {
						return;
					}
					const toolEvent = [...st.streamingEvents]
						.reverse()
						.find(
							(e) =>
								e.kind === 'tool' &&
								e.toolCall.toolName === event.toolName &&
								!e.toolCall.done,
						);
					if (toolEvent?.kind === 'tool') {
						toolEvent.toolCall.result = event.result;
						toolEvent.toolCall.done = true;
						if (event.displayText) {
							toolEvent.toolCall.displayText = event.displayText;
						}
						if (event.iconKey) {
							toolEvent.toolCall.iconKey = event.iconKey;
						}
					}
				});
			} else if (event.type === 'approval') {
				set((s) => {
					const st = s.streams[conversationId];
					if (st) {
						// The SSE event is already an `ApprovalEventDTO`, the same
						// shape the slot is typed against — pass through verbatim
						// rather than re-projecting (which previously dropped any
						// fields the projection didn't enumerate explicitly).
						st.pendingApproval = event;
						delete st.executionId;
						st.streamingStatus = 'awaiting_approval';
						st.isStreaming = false;
						st.isCompacting = false;
					}
				});
				break;
			} else if (event.type === 'clarification') {
				set((s) => {
					const st = s.streams[conversationId];
					if (st) {
						// Same rationale as the approval branch — `event` is a
						// `ClarificationEventDTO` whose `fields` already carry
						// `allowCustom` (which the previous manual projection
						// silently stripped).
						st.pendingClarification = event;
						delete st.executionId;
						st.streamingStatus = 'awaiting_clarification';
						st.isStreaming = false;
						st.isCompacting = false;
					}
				});
				break;
			} else if (event.type === 'error') {
				// MCP/SigNoz auth expired mid-execution — signal the caller to
				// re-issue the originating action. The retry's REST call will hit
				// 401 and the shared axios `interceptorRejected` will rotate the
				// access token + replay, so we don't refresh here ourselves.
				// (Backend sets `retryAction: 'manual'`, so the failed execution
				// can't itself be resumed — only a fresh one helps.)
				if (event.error.code === 'invalid_token') {
					throw new AuthExpiredError();
				}
				throw Object.assign(new Error(event.error.message), {
					retryAction: event.retryAction,
					code: event.error.code,
				});
			} else if (event.type === 'conversation' && event.title) {
				set((s) => {
					if (s.conversations[conversationId]) {
						s.conversations[conversationId].title = event.title;
					}
				});
			} else if (event.type === 'done') {
				const { nextExecutionId } = event;
				if (nextExecutionId) {
					set((s) => {
						const stream = s.streams[conversationId];
						if (stream?.executionId === executionId) {
							stream.nextExecutionId = nextExecutionId;
						}
					});
				}
				break;
			}
		}
		// An aborted reader can end normally without yielding another event.
		throwIfAborted(signal);
	} finally {
		text.dispose();
		if (streamTextFlushes.get(conversationId) === text.flush) {
			streamTextFlushes.delete(conversationId);
		}
	}
}

/**
 * Converts streaming event items into persisted MessageBlocks.
 */
function streamEventsToBlocks(
	events: ConversationStreamState['streamingEvents'],
): MessageBlock[] {
	return events
		.map((e): MessageBlock | null => {
			if (e.kind === 'text') {
				return { type: 'text', content: e.content };
			}
			if (e.kind === 'thinking') {
				return { type: 'thinking', content: e.content };
			}
			if (e.kind === 'steering') {
				const { kind, ...correction } = e;
				return { type: kind, ...correction };
			}
			if (e.kind === 'tool') {
				return {
					type: 'tool_call',
					toolCallId: e.toolCall.toolName, // best available id during streaming
					toolName: e.toolCall.toolName,
					toolInput: e.toolCall.input,
					result: e.toolCall.result,
					success: e.toolCall.done,
					displayText: e.toolCall.displayText,
					iconKey: e.toolCall.iconKey,
				};
			}
			return null;
		})
		.filter((b): b is MessageBlock => b !== null);
}

/**
 * Commits accumulated streaming text as a message and removes the stream entry.
 */
function finalizeStreamingMessage(
	conversationId: string,
	set: StoreSetter,
	get: StoreGetter,
): void {
	const stream = get().streams[conversationId];
	if (!stream) {
		return;
	}
	set((s) => {
		commitBufferedReply(s, conversationId, 'complete');
		delete s.streams[conversationId];
	});
	if (stream.nextExecutionId) {
		// Reload the saved user turn before joining its stream, even in a background chat.
		void get().loadThread(conversationId, { background: true });
	}
}

function dropUnreadReply(s: AIAssistantStore, conversationId: string): void {
	s.unreadReplyIds = s.unreadReplyIds.filter((id) => id !== conversationId);
}

function setThreadLoading(
	s: AIAssistantStore,
	threadId: string,
	isLoading: boolean,
): void {
	const others = s.loadingThreadIds.filter((id) => id !== threadId);
	s.loadingThreadIds = isLoading ? [...others, threadId] : others;
}

function hasPendingInput(conversationId: string, get: StoreGetter): boolean {
	const stream = get().streams[conversationId];
	return Boolean(stream?.pendingApproval || stream?.pendingClarification);
}

/**
 * Commits a failed turn as an error message and removes the stream entry.
 * When the failure is manually retryable and a `retry` thunk is supplied, the
 * thunk is stashed in `retryRegistry` so the bubble's Retry button can replay
 * the originating action.
 */
function finalizeStreamingError(
	conversationId: string,
	resolution: AssistantErrorResolution,
	set: StoreSetter,
	retry?: () => Promise<void>,
): void {
	const { message, code, retryAction, isRateLimit } = resolution;

	if (retryAction === RetryActionDTO.manual && retry) {
		retryRegistry.set(conversationId, retry);
	} else {
		retryRegistry.delete(conversationId);
	}

	set((s) => {
		commitBufferedReply(s, conversationId, 'failed');
		const conv = s.conversations[conversationId];
		if (conv) {
			conv.messages.push({
				id: uuidv4(),
				role: 'assistant',
				content: message,
				createdAt: Date.now(),
				isError: true,
				retryAction,
				...(code ? { errorCode: code } : {}),
				...(isRateLimit ? { isRateLimitError: true } : {}),
			});
			conv.updatedAt = Date.now();
		}
		// Redis replay can expire while the execution is still accepting inputs.
		if (
			code === ErrorCodeDTO.replay_unavailable &&
			s.streams[conversationId]?.executionId
		) {
			resetStreamingState(s, conversationId, code);
		} else {
			delete s.streams[conversationId];
		}
	});
}

/**
 * Shared streaming wrapper for actions that have no pre-stream setup beyond
 * resetting state (approve / clarify / regenerate). Streams the execution,
 * finalizes the message on success, and on failure resolves the error +
 * registers `retry` (the caller's own re-invocation) so the bubble can replay
 * it. `sendMessage` does not use this — it owns thread-creation/re-keying and
 * runs its own equivalent loop.
 */
async function streamAndFinalize(
	conversationId: string,
	start: () => Promise<string>,
	fallback: string,
	operation: string,
	set: StoreSetter,
	get: StoreGetter,
	retry: () => Promise<void>,
): Promise<void> {
	try {
		await streamWithRetry(conversationId, start, set);
		if (!hasPendingInput(conversationId, get)) {
			finalizeStreamingMessage(conversationId, set, get);
		}
	} catch (err) {
		// Abort errors are expected when the user cancels — not a failure.
		if (err instanceof DOMException && err.name === 'AbortError') {
			return;
		}
		reportAssistantError(operation, err);
		const resolution = resolveAssistantError(err, fallback);
		finalizeStreamingError(conversationId, resolution, set, retry);
	}
}

// ---------------------------------------------------------------------------
// Store interface
// ---------------------------------------------------------------------------

type QueueFollowUp = (text: string) => Promise<boolean>;

export interface AIAssistantStore {
	// UI state
	isDrawerOpen: boolean;
	isModalOpen: boolean;
	/** The bottom strip's recent-conversations list. */
	isHistoryOpen: boolean;
	activeConversationId: string | null;

	// Data
	conversations: Record<string, Conversation>;

	// Per-conversation streaming state
	streams: Record<string, ConversationStreamState>;

	/** Thread ids whose finished reply no open view has shown yet, oldest first; persisted. */
	unreadReplyIds: string[];

	/**
	 * Persists answered state for interactive blocks (ai-question, ai-confirm)
	 * so re-renders/remounts don't reset the answered UI.
	 */
	answeredBlocks: Record<string, string>;

	// Loading state
	isLoadingThreads: boolean;
	/** Threads whose messages are being fetched. */
	loadingThreadIds: string[];
	/** True once `fetchThreads` has succeeded; a failed fetch leaves it false. */
	hasLoadedThreads: boolean;

	// Markdown actions can queue through the mounted composer without owning another request.
	queueFollowUps: Partial<Record<string, QueueFollowUp>>;

	// Actions
	connectComposer: (id: string, queue: QueueFollowUp) => () => void;
	openDrawer: () => void;
	closeDrawer: () => void;
	openModal: () => void;
	closeModal: () => void;
	minimizeModal: () => void;
	setHistoryOpen: (open: boolean) => void;
	fetchThreads: () => Promise<void>;
	loadThread: (
		threadId: string,
		options?: { background?: boolean },
	) => Promise<void>;
	startNewConversation: () => string;
	setActiveConversation: (id: string) => void;
	clearConversation: (id: string) => void;
	markReplyRead: (id: string) => void;
	archiveConversation: (id: string) => void;
	restoreConversation: (id: string) => void;
	renameConversation: (id: string, title: string) => Promise<void>;
	markBlockAnswered: (messageId: string, answer: string) => void;
	sendMessage: (text: string, options: SendMessageOptions) => Promise<void>;
	approveAction: (conversationId: string, approvalId: string) => Promise<void>;
	rejectAction: (conversationId: string, approvalId: string) => Promise<void>;
	submitClarification: (
		conversationId: string,
		clarificationId: string,
		answers: Record<string, unknown>,
	) => Promise<void>;
	cancelStream: (conversationId: string) => void;
	regenerateAssistantMessage: (
		conversationId: string,
		messageId: string,
	) => Promise<void>;
	/** Replays the originating action for a manually-retryable error bubble. */
	retryAssistantMessage: (conversationId: string) => Promise<void>;
	submitMessageFeedback: (
		messageId: string,
		rating: FeedbackRating,
		comment?: string,
	) => Promise<void>;
}

// ---------------------------------------------------------------------------
// Server → client converters
// ---------------------------------------------------------------------------

/**
 * The DTO models a persisted block as `{ [key: string]: unknown }`. This
 * helper narrows each entry to the typed `MessageBlock` discriminated union
 * the UI renders against.
 */
function toBlocks(
	raw: MessageSummaryV2DTOBlocksAnyOfItem[] | null | undefined,
): MessageBlock[] | undefined {
	if (!raw || raw.length === 0) {
		return undefined;
	}
	return raw
		.map((b): MessageBlock | null => {
			if (b.type === 'text') {
				return {
					type: 'text',
					content: typeof b.content === 'string' ? b.content : '',
				};
			}
			if (b.type === 'thinking') {
				return {
					type: 'thinking',
					content: typeof b.content === 'string' ? b.content : '',
				};
			}
			if (
				b.type === 'steering' &&
				typeof b.inputId === 'string' &&
				typeof b.content === 'string'
			) {
				const mentions = parseMentions(b.mentions);
				return {
					type: 'steering',
					inputId: b.inputId,
					content: b.content,
					...(mentions && { mentions }),
				};
			}
			if (b.type === 'tool_call' && typeof b.toolName === 'string') {
				return {
					type: 'tool_call',
					toolCallId: typeof b.toolCallId === 'string' ? b.toolCallId : '',
					toolName: b.toolName,
					toolInput: b.toolInput,
					result: b.result,
					success: typeof b.success === 'boolean' ? b.success : undefined,
					displayText: typeof b.displayText === 'string' ? b.displayText : undefined,
					iconKey: typeof b.iconKey === 'string' ? b.iconKey : undefined,
				};
			}
			return null;
		})
		.filter((b): b is MessageBlock => b !== null);
}

/**
 * `sendMessage` prepends a `[PAGE_CONTEXT]…[/PAGE_CONTEXT]` block to the user's
 * text so the agent has the available page actions + state. The backend stores
 * and returns the full string, which would otherwise leak into the user's
 * bubble on reload. Strip it once here so every consumer of the store sees
 * just the original prompt.
 */
const PAGE_CONTEXT_PREFIX_RE = /^\[PAGE_CONTEXT\][\s\S]*?\[\/PAGE_CONTEXT\]\n?/;

function stripPageContextPrefix(content: string): string {
	return content.replace(PAGE_CONTEXT_PREFIX_RE, '');
}

/**
 * Parse a backend ISO timestamp into ms epoch, falling back to `now()` when the
 * value is missing or unparseable. Without this guard, a null/invalid date from
 * the API turns into NaN and surfaces in the UI as "Invalid Date".
 */
function toMs(value: string | null | undefined): number {
	const t = value ? new Date(value).getTime() : NaN;
	return Number.isFinite(t) ? t : Date.now();
}

function toMessage(m: MessageSummary): Message {
	const rawContent = m.content ?? '';
	const content =
		m.role === 'user' ? stripPageContextPrefix(rawContent) : rawContent;
	return {
		id: m.messageId,
		executionId: m.executionId ?? undefined,
		role: m.role as MessageRole,
		content,
		context: m.context ?? undefined,
		blocks: toBlocks(m.blocks),
		actions: m.actions ?? undefined,
		feedbackRating: m.feedbackRating ?? undefined,
		createdAt: toMs(m.createdAt),
	};
}

// ---------------------------------------------------------------------------
// Misc store helpers
// ---------------------------------------------------------------------------

function deriveTitle(text: string): string {
	const trimmed = text.trim().replace(/\s+/g, ' ');
	return trimmed.length > 60 ? `${trimmed.slice(0, 60)}…` : trimmed;
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const useAIAssistantStore = create<AIAssistantStore>()(
	persist(
		immer<AIAssistantStore>((set, get) => ({
			isDrawerOpen: false,
			isModalOpen: false,
			isHistoryOpen: false,
			activeConversationId: null,
			conversations: {},
			streams: {},
			unreadReplyIds: [],
			isLoadingThreads: false,
			loadingThreadIds: [],
			hasLoadedThreads: false,
			answeredBlocks: {},
			queueFollowUps: {},

			connectComposer: (id, queue) => {
				set((state) => {
					state.queueFollowUps[id] = queue;
				});
				return (): void => {
					set((state) => {
						if (state.queueFollowUps[id] === queue) {
							delete state.queueFollowUps[id];
						}
					});
				};
			},

			openDrawer: (): void => {
				set((state) => {
					state.isDrawerOpen = true;
					state.isHistoryOpen = false;
					if (!state.activeConversationId) {
						const id = uuidv4();
						state.conversations[id] = {
							id,
							messages: [],
							createdAt: Date.now(),
							updatedAt: Date.now(),
						};
						state.activeConversationId = id;
					}
				});
			},

			closeDrawer: (): void => {
				set((state) => {
					state.isDrawerOpen = false;
				});
			},

			openModal: (): void => {
				set((state) => {
					state.isModalOpen = true;
					state.isHistoryOpen = false;
					if (!state.activeConversationId) {
						const id = uuidv4();
						state.conversations[id] = {
							id,
							messages: [],
							createdAt: Date.now(),
							updatedAt: Date.now(),
						};
						state.activeConversationId = id;
					}
				});
			},

			closeModal: (): void => {
				set((state) => {
					state.isModalOpen = false;
				});
			},

			minimizeModal: (): void => {
				set((state) => {
					state.isModalOpen = false;
					state.isDrawerOpen = true;
					state.isHistoryOpen = false;
					if (!state.activeConversationId) {
						const id = uuidv4();
						state.conversations[id] = {
							id,
							messages: [],
							createdAt: Date.now(),
							updatedAt: Date.now(),
						};
						state.activeConversationId = id;
					}
				});
			},

			// One Noz surface at a time: the list replaces the panel behind it.
			setHistoryOpen: (open: boolean): void => {
				set((state) => {
					state.isHistoryOpen = open;
					if (open) {
						state.isDrawerOpen = false;
					}
				});
			},

			fetchThreads: async (): Promise<void> => {
				// A chat created during pagination may be newer than the first page.
				const knownIds = Object.keys(get().conversations);
				set((s) => {
					s.isLoadingThreads = true;
				});
				try {
					const [activeThreads, archivedThreads] = await Promise.all([
						fetchAllThreadSummaries('false'),
						fetchAllThreadSummaries('true'),
					]);
					const allThreads = [...activeThreads, ...archivedThreads];

					let activeThreadIdToLoad: string | null = null;

					set((s) => {
						const serverThreadIds = new Set(
							allThreads.map((thread) => thread.threadId),
						);

						for (const id of knownIds) {
							const threadId = s.conversations[id]?.threadId;
							if (threadId && !serverThreadIds.has(threadId)) {
								delete s.conversations[id];
							}
						}

						for (const thread of allThreads) {
							const existingEntry = Object.entries(s.conversations).find(
								([, conv]) => conv.threadId === thread.threadId,
							);
							const mapped = {
								id: thread.threadId,
								threadId: thread.threadId,
								composerId: existingEntry?.[1].composerId,
								title: thread.title ?? undefined,
								messages: existingEntry?.[1].messages ?? [],
								createdAt: toMs(thread.createdAt),
								updatedAt: toMs(thread.updatedAt),
								archived: thread.archived,
							};

							if (existingEntry && existingEntry[0] !== thread.threadId) {
								delete s.conversations[existingEntry[0]];
							}

							s.conversations[thread.threadId] = mapped;
						}

						// Restored ids may name a deleted, archived or another user's thread.
						s.unreadReplyIds = s.unreadReplyIds.filter((id) => {
							const conv = s.conversations[id];
							return Boolean(conv && !conv.archived);
						});

						s.isLoadingThreads = false;
						s.hasLoadedThreads = true;

						// Clear the rehydrate-time hydration flag on any entries
						// the server didn't claim — those are local-only chats
						// the user started but never sent. Server-mapped entries
						// were already replaced above and don't carry the flag.
						for (const conv of Object.values(s.conversations)) {
							if (conv.isHydrating) {
								delete conv.isHydrating;
							}
						}

						// If the active conversation matches a known thread but
						// has no messages yet (typical on refresh), flip to the
						// per-thread loading flag in the same set() so the
						// skeleton stays visible without a flicker.
						const id = s.activeConversationId;
						if (id) {
							const conv = s.conversations[id];
							if (conv?.threadId && conv.messages.length === 0) {
								activeThreadIdToLoad = conv.threadId;
								if (!s.streams[id]?.isStreaming) {
									setThreadLoading(s, conv.threadId, true);
								}
							}
						}
					});

					// Hydrate the active conversation's messages on reload. The
					// rehydrate-time loadThread used to do this, but it ran at
					// module-load — before the AI base URL was configured — so
					// it always failed. Now that fetchThreads has populated
					// `threadId`s, we can confidently load the right one.
					if (activeThreadIdToLoad) {
						void get().loadThread(activeThreadIdToLoad);
					}
				} catch (err) {
					reportAssistantError('fetchThreads', err);
					set((s) => {
						s.isLoadingThreads = false;
						for (const conv of Object.values(s.conversations)) {
							if (conv.isHydrating) {
								delete conv.isHydrating;
							}
						}
					});
				}
			},

			// eslint-disable-next-line sonarjs/cognitive-complexity
			loadThread: async (threadId, { background = false } = {}): Promise<void> => {
				const stream = get().streams[threadId];
				// The cancel request will refresh the thread. Reopening it now would restore the old question.
				if (
					!background &&
					stream?.streamingStatus === STREAM_STOPPING &&
					!stream.executionId
				) {
					get().setActiveConversation(threadId);
					return;
				}
				const replayUnavailable =
					stream?.streamingStatus === ErrorCodeDTO.replay_unavailable;
				const recoveringId =
					replayUnavailable || stream?.streamingStatus === STREAM_STOPPING
						? stream?.executionId
						: undefined;
				// Refreshing a live or paused reply must not block the next queued turn.
				const trackLoading = !stream;
				if (
					background &&
					(!get().conversations[threadId]?.threadId ||
						get().conversations[threadId].archived ||
						(!recoveringId &&
							(get().loadingThreadIds.includes(threadId) || stream?.isStreaming)) ||
						hasPendingInput(threadId, get))
				) {
					return;
				}
				set((s) => {
					if (trackLoading) {
						setThreadLoading(s, threadId, true);
					}
					if (!background) {
						s.activeConversationId = threadId;
					}
				});
				try {
					const detail = await getThreadDetail(threadId);
					const current = get().conversations[threadId];
					const decision = detail.pendingApproval ?? detail.pendingClarification;
					const replayId = decision ? null : detail.activeExecutionId;
					// A stale refresh must not rejoin a stopped reply or reopen a canceled question.
					if (
						(background && (!current?.threadId || current.archived)) ||
						get().streams[threadId] !== stream ||
						(!replayUnavailable && replayId && stream?.executionId === replayId)
					) {
						if (trackLoading) {
							set((s) => setThreadLoading(s, threadId, false));
						}
						return;
					}
					set((s) => {
						if (recoveringId && replayId !== recoveringId) {
							delete s.streams[threadId];
						}
						s.conversations[threadId] = {
							id: threadId,
							threadId: detail.threadId,
							composerId: current?.composerId,
							title: detail.title ?? undefined,
							messages: (detail.messages ?? [])
								.map(toMessage)
								.filter(
									(m) =>
										m.content.trim() || m.blocks?.some((b) => b.type === 'steering'),
								),
							createdAt: toMs(detail.createdAt),
							updatedAt: toMs(detail.updatedAt),
							archived: detail.archived,
						};
						if (decision) {
							s.streams[threadId] = {
								isStreaming: false,
								streamingContent: '',
								streamingStatus: detail.pendingApproval
									? 'awaiting_approval'
									: 'awaiting_clarification',
								streamingEvents: [],
								streamingMessageId: null,
								streamingActions: null,
								// ApprovalSummaryDTO / ClarificationSummaryDTO are structurally
								// compatible with the SSE event DTOs used by ConversationStreamState.
								pendingApproval: detail.pendingApproval ?? null,
								pendingClarification: detail.pendingClarification ?? null,
								startedAt: null,
								isCompacting: false,
							};
						}
						if (trackLoading) {
							setThreadLoading(s, threadId, false);
						}
					});

					// Reconnect to SSE if backend execution is still running
					// and we don't already have an active SSE reader for this
					// thread. No auth-retry wrapper here: on `invalid_token`
					// there's no "originating action" to redo — reopening the
					// same dead executionId would just re-emit the failure.
					// Report the failure without offering to repeat the original send.
					if (
						replayId &&
						replayId !== recoveringId &&
						!streamControllers.has(threadId)
					) {
						set((s) => {
							resetStreamingState(s, threadId);
						});
						const ctrl = newStreamController(threadId);
						try {
							await runStreamingLoop(replayId, {
								conversationId: threadId,
								set,
								signal: ctrl.signal,
							});
						} catch (err) {
							if (!ctrl.signal.aborted) {
								const resolution = resolveAssistantError(
									err,
									'Could not load the reply. Reopen this conversation to try again.',
								);
								finalizeStreamingError(
									threadId,
									{ ...resolution, retryAction: RetryActionDTO.none },
									set,
								);
							}
							return;
						} finally {
							releaseStreamController(threadId, ctrl);
						}
						if (!ctrl.signal.aborted && !hasPendingInput(threadId, get)) {
							finalizeStreamingMessage(threadId, set, get);
						}
					}
				} catch (err) {
					if (trackLoading) {
						set((s) => setThreadLoading(s, threadId, false));
					}
					if (err instanceof DOMException && err.name === 'AbortError') {
						return;
					}
					reportAssistantError('loadThread', err);
				}
			},

			startNewConversation: (): string => {
				const id = uuidv4();
				set((state) => {
					state.conversations[id] = {
						id,
						messages: [],
						createdAt: Date.now(),
						updatedAt: Date.now(),
					};
					state.activeConversationId = id;
				});
				return id;
			},

			setActiveConversation: (id: string): void => {
				set((state) => {
					state.activeConversationId = id;
				});
			},

			clearConversation: (id: string): void => {
				disconnectAndCommit(id, set, get);
				set((state) => {
					if (state.conversations[id]) {
						state.conversations[id].messages
							.map((m) => m.id)
							.forEach((mid) => {
								delete state.answeredBlocks[mid];
							});
						state.conversations[id].messages = [];
						state.conversations[id].title = undefined;
						state.conversations[id].threadId = undefined;
						state.conversations[id].archived = false;
						state.conversations[id].updatedAt = Date.now();
					}
					dropUnreadReply(state, id);
				});
			},

			markReplyRead: (id: string): void => {
				set((state) => {
					dropUnreadReply(state, id);
				});
			},

			archiveConversation: (id: string): void => {
				const conv = get().conversations[id];
				if (!conv) {
					return;
				}
				disconnectAndCommit(id, set, get);
				set((state) => {
					dropUnreadReply(state, id);
				});
				if (conv.threadId) {
					updateThread(conv.threadId, { archived: true }).catch((err) => {
						reportAssistantError('archiveThread', err);
					});
					set((state) => {
						const c = state.conversations[id];
						if (c) {
							c.archived = true;
						}
						if (state.activeConversationId === id) {
							const remaining = Object.values(state.conversations)
								.filter((a) => !a.archived)
								.sort(
									(a, b) => (b.updatedAt ?? b.createdAt) - (a.updatedAt ?? a.createdAt),
								);
							state.activeConversationId = remaining[0]?.id ?? null;
						}
					});
				} else {
					set((state) => {
						delete state.conversations[id];
						if (state.activeConversationId === id) {
							const remaining = Object.values(state.conversations).sort(
								(a, b) => (b.updatedAt ?? b.createdAt) - (a.updatedAt ?? a.createdAt),
							);
							state.activeConversationId = remaining[0]?.id ?? null;
						}
					});
				}
			},

			restoreConversation: (id: string): void => {
				const conv = get().conversations[id];
				if (!conv?.threadId) {
					return;
				}
				updateThread(conv.threadId, { archived: false })
					.then(() => {
						return set((state) => {
							const c = state.conversations[id];
							if (c) {
								c.archived = false;
							}
						});
					})
					.catch((err) => {
						reportAssistantError('restoreThread', err);
					});
			},

			renameConversation: async (id: string, title: string): Promise<void> => {
				const trimmed = title.trim() || undefined;
				const conv = get().conversations[id];
				if (!conv) {
					return;
				}
				const previousTitle = conv.title;

				// Optimistic local update so the sidebar reflects the rename
				// immediately. Reconciled or reverted below once the backend
				// responds — without that, an in-flight `loadThread` /
				// `fetchThreads` can resolve with the pre-rename title and
				// clobber the optimistic value.
				set((state) => {
					if (state.conversations[id]) {
						state.conversations[id].title = trimmed;
					}
				});

				if (!conv.threadId) {
					return;
				}

				try {
					const updated = await updateThread(conv.threadId, {
						title: trimmed ?? null,
					});
					set((state) => {
						if (state.conversations[id]) {
							state.conversations[id].title = updated.title ?? undefined;
						}
					});
				} catch (err) {
					reportAssistantError('renameThread', err);
					set((state) => {
						if (state.conversations[id]) {
							state.conversations[id].title = previousTitle;
						}
					});
				}
			},

			markBlockAnswered: (messageId: string, answer: string): void => {
				set((state) => {
					state.answeredBlocks[messageId] = answer;
				});
			},

			// eslint-disable-next-line sonarjs/cognitive-complexity
			sendMessage: async (
				text: string,
				{ timeContext, attachments, context }: SendMessageOptions,
			): Promise<void> => {
				const convId = get().activeConversationId;
				if (!convId || !get().conversations[convId]) {
					return;
				}

				// A concurrent follow-up belongs in the queue. Only Stop cancels a reply.
				if (
					get().streams[convId]?.isStreaming ||
					get().loadingThreadIds.includes(convId) ||
					hasPendingInput(convId, get)
				) {
					return;
				}

				const userMessage: Message = {
					id: uuidv4(),
					role: 'user',
					content: text,
					attachments,
					context,
					createdAt: Date.now(),
				};

				set((state) => {
					const conv = state.conversations[convId];
					conv.messages.push(userMessage);
					conv.updatedAt = Date.now();
					if (!conv.title && text.trim()) {
						conv.title = deriveTitle(text);
					}
					resetStreamingState(state, convId);
				});

				// The full send — ensure a backend thread exists (re-keying the
				// optimistic client UUID on first send), POST the message, and
				// stream the reply. Defined as a closure so the error bubble's
				// Retry button can replay it without re-pushing the user message.
				const runSend = async (cid: string): Promise<void> => {
					let targetConvId = cid;
					try {
						let { threadId } = get().conversations[targetConvId];
						if (!threadId) {
							threadId = await createThreadForSend(targetConvId);
							// Re-key the conversation from client UUID to backend threadId
							// so fetchThreads won't create a duplicate entry later.
							const oldId = targetConvId;
							const newId = threadId;
							moveDraft(oldId, newId);
							set((s) => {
								const conv = s.conversations[oldId];
								if (conv) {
									conv.composerId = oldId;
									conv.id = newId;
									conv.threadId = newId;
									s.conversations[newId] = conv;
									delete s.conversations[oldId];
									if (s.activeConversationId === oldId) {
										s.activeConversationId = newId;
									}
									const stream = s.streams[oldId];
									if (stream) {
										s.streams[newId] = stream;
										delete s.streams[oldId];
									}
								}
							});
							targetConvId = newId;
						}
						const tid = threadId;
						await streamWithRetry(
							targetConvId,
							async (signal) => {
								const executionId = await sendMessageToThread(
									tid,
									{ content: text, timeContext, ...(context ? { context } : {}) },
									{ canReconnect: !unstoppedThreads.has(tid) },
								);
								if (!signal.aborted) {
									unstoppedThreads.delete(tid);
								}
								return executionId;
							},
							set,
						);

						if (!hasPendingInput(targetConvId, get)) {
							finalizeStreamingMessage(targetConvId, set, get);
						}
					} catch (err) {
						// Abort errors are expected when the user cancels — not a failure.
						if (err instanceof DOMException && err.name === 'AbortError') {
							return;
						}
						reportAssistantError('sendMessage', err);
						const resolution = resolveAssistantError(
							err,
							'Something went wrong while fetching the response. Please try again.',
						);
						finalizeStreamingError(targetConvId, resolution, set, () =>
							runSend(targetConvId),
						);
					}
				};

				await runSend(convId);
			},

			approveAction: async (
				conversationId: string,
				approvalId: string,
			): Promise<void> => {
				set((s) => {
					const st = s.streams[conversationId];
					if (st) {
						st.pendingApproval = null;
						st.isStreaming = true;
						st.streamingStatus = 'resumed';
						st.startedAt ??= Date.now();
					} else {
						resetStreamingState(s, conversationId);
					}
				});

				const run = (): Promise<void> =>
					streamAndFinalize(
						conversationId,
						() => approveExecution(approvalId),
						'Something went wrong while processing the approval. Please try again.',
						'approveAction',
						set,
						get,
						run,
					);
				await run();
			},

			rejectAction: async (
				conversationId: string,
				approvalId: string,
			): Promise<void> => {
				try {
					await rejectExecution(approvalId);
				} catch (err) {
					reportAssistantError('rejectAction', err);
				}
				set((s) => {
					if (
						s.streams[conversationId]?.pendingApproval?.approvalId === approvalId
					) {
						commitBufferedReply(s, conversationId, 'interrupted');
						delete s.streams[conversationId];
					}
				});
			},

			cancelStream: (conversationId: string): void => {
				const threadId = get().conversations[conversationId]?.threadId;
				const stream = get().streams[conversationId];
				if (stream?.streamingStatus === STREAM_STOPPING) {
					return;
				}
				const executionId =
					stream?.executionId ??
					stream?.pendingClarification?.executionId ??
					stream?.pendingApproval?.executionId;
				disconnectAndCommit(
					conversationId,
					set,
					get,
					Boolean(threadId && executionId),
				);
				if (!threadId) {
					return;
				}
				const stopping = get().streams[conversationId];
				const reconcile = (canceled: boolean): void => {
					if (!executionId || get().streams[conversationId] !== stopping) {
						return;
					}
					// A live reply can pause while the cancel request is in flight.
					// Resume polling only once the server has handled the request.
					set((s) => {
						const current = s.streams[conversationId];
						current.executionId = executionId;
						if (!canceled) {
							current.streamingStatus = ErrorCodeDTO.replay_unavailable;
						}
					});
					void get().loadThread(threadId, { background: true });
				};
				void requestCancel(conversationId, threadId).then(reconcile);
			},

			regenerateAssistantMessage: async (
				conversationId: string,
				messageId: string,
			): Promise<void> => {
				const conv = get().conversations[conversationId];
				if (!conv) {
					return;
				}
				const targetIndex = conv.messages.findIndex((m) => m.id === messageId);
				if (targetIndex < 0) {
					return;
				}

				// The backend rewinds history up to (excluding) `messageId` and
				// kicks off a fresh execution. Mirror that locally so the
				// streaming bubble doesn't render alongside the stale reply
				// that's about to be replaced.
				set((s) => {
					const c = s.conversations[conversationId];
					if (c) {
						c.messages = c.messages.slice(0, targetIndex);
					}
					resetStreamingState(s, conversationId);
				});

				const run = (): Promise<void> =>
					streamAndFinalize(
						conversationId,
						() => regenerateMessage(messageId),
						'Something went wrong while regenerating the response. Please try again.',
						'regenerateAssistantMessage',
						set,
						get,
						run,
					);
				await run();
			},

			submitMessageFeedback: async (
				messageId: string,
				rating: FeedbackRating,
				comment?: string,
			): Promise<void> => {
				const { activeConversationId } = get();
				if (!activeConversationId) {
					return;
				}

				set((s) => {
					const conv = s.conversations[activeConversationId];
					if (!conv) {
						return;
					}
					const msg = conv.messages.find((m) => m.id === messageId);
					if (msg) {
						msg.feedbackRating = rating;
					}
				});

				try {
					await submitFeedback(messageId, rating, comment);
				} catch (err) {
					reportAssistantError('submitMessageFeedback', err);
				}
			},

			submitClarification: async (
				conversationId: string,
				clarificationId: string,
				answers: Record<string, unknown>,
			): Promise<void> => {
				set((s) => {
					const st = s.streams[conversationId];
					if (st) {
						st.pendingClarification = null;
						st.isStreaming = true;
						st.streamingStatus = 'resumed';
						st.startedAt ??= Date.now();
					} else {
						resetStreamingState(s, conversationId);
					}
				});

				const run = (): Promise<void> =>
					streamAndFinalize(
						conversationId,
						() => clarifyExecution(clarificationId, answers),
						'Something went wrong while processing your answers. Please try again.',
						'submitClarification',
						set,
						get,
						run,
					);
				await run();
			},

			retryAssistantMessage: async (conversationId: string): Promise<void> => {
				const retry = retryRegistry.get(conversationId);
				if (!retry) {
					return;
				}
				retryRegistry.delete(conversationId);

				// Drop the trailing error bubble we're retrying from and reset the
				// stream so the in-progress retry renders immediately. The retry
				// thunk replays the originating action without re-pushing the
				// user's message.
				set((s) => {
					const conv = s.conversations[conversationId];
					if (conv) {
						const last = conv.messages[conv.messages.length - 1];
						if (last?.isError) {
							conv.messages.pop();
						}
					}
					resetStreamingState(s, conversationId);
				});

				await retry();
			},
		})),
		{
			name: 'ai-assistant-store',
			version: 3,
			partialize: (state) => ({
				isDrawerOpen: state.isDrawerOpen,
				answeredBlocks: state.answeredBlocks,
				// Persist the active conversation so a page reload returns the
				// user to the same thread instead of dumping them into a new one.
				activeConversationId: state.activeConversationId,
				// A reply needs a thread, and a chat is re-keyed to its threadId on first send.
				unreadReplyIds: state.unreadReplyIds,
			}),
			migrate: (): Partial<AIAssistantStore> => ({
				isDrawerOpen: false,
				answeredBlocks: {},
				activeConversationId: null,
			}),
			onRehydrateStorage:
				() =>
				(state): void => {
					if (!state) {
						return;
					}

					// Restored an active conversation id: prime an empty entry so
					// the UI has something to render immediately, and flag the
					// store as loading so ConversationView shows a skeleton —
					// not an empty thread — while AppLayout's fetchThreads
					// catches up. Without this flag the user sees a flicker of
					// "empty conversation" before the skeleton appears.
					//
					// We can't call loadThread here — rehydrate fires at module
					// load, long before useIsAIAssistantEnabled has set the URL.
					if (state.activeConversationId) {
						const id = state.activeConversationId;
						if (!state.conversations[id]) {
							state.conversations[id] = {
								id,
								messages: [],
								createdAt: Date.now(),
								updatedAt: Date.now(),
								isHydrating: true,
							};
						} else {
							state.conversations[id].isHydrating = true;
						}
						state.isLoadingThreads = true;
						return;
					}

					if (state.isDrawerOpen || state.isModalOpen) {
						state.startNewConversation();
					}
				},
		},
	),
);

// Standalone imperative accessors
export const openAIAssistant = (): void =>
	useAIAssistantStore.getState().openDrawer();
/** Opens the panel on a fresh chat, reusing the open one while nothing has been sent in it. */
export const openNewAIAssistantChat = (): void => {
	const {
		activeConversationId,
		conversations,
		startNewConversation,
		openDrawer,
	} = useAIAssistantStore.getState();
	const active = activeConversationId
		? conversations[activeConversationId]
		: undefined;
	if (
		!active ||
		active.threadId ||
		active.isHydrating ||
		active.messages.length > 0
	) {
		startNewConversation();
	}
	openDrawer();
};
export const openAIAssistantModal = (): void =>
	useAIAssistantStore.getState().openModal();
