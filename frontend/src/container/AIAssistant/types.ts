/**
 * UI types for the AI Assistant.
 *
 * Wherever the OpenAPI-generated DTOs in `@signozhq/noz-client`
 * already capture the right shape, this module re-exports them.
 *
 * A type is defined locally only when the UI needs a different shape than
 * the API — typically because:
 *   • the DTO is too loose to render against (e.g. `blocks` is `unknown[]`)
 *   • the UI uses numeric millisecond timestamps instead of ISO strings
 *   • the UI mints a synthetic `id` before the server has assigned a `threadId`
 *   • client-only state (attachments, streaming aggregations) has no API form
 */
import type { RefObject } from 'react';
import type {
	ApprovalEventDTO,
	ClarificationEventDTO,
	CreateThreadInputV2DTO,
	ErrorCodeDTO,
	FeedbackRatingDTO,
	InputModeDTO,
	ManualReferenceDTO,
	MessageActionDTO,
	MessageContextV2DTO,
	MessageTimeContextDTO,
	RetryActionDTO,
	ThreadInputDTO,
} from '@signozhq/noz-client';

import type { SelectedContextItem } from './components/ChatInput/types';

/** Client-only file attachment — no API equivalent (uploads happen via data URLs). */
export interface MessageAttachment {
	name: string;
	type: string;
	/** data URI for images, or a download URL for other files */
	dataUrl: string;
}

export interface SendMessageOptions {
	/** When the user pressed Send, in their SigNoz timezone; retries reuse it. */
	timeContext: MessageTimeContextDTO;
	attachments?: MessageAttachment[];
	context?: MessageContextV2DTO;
}

export interface ComposerDraft {
	text: string;
	selectedContexts: SelectedContextItem[];
}

/** Narrowed from DTO `MessageSummaryV2DTO.role: string`. The UI only cares about user/assistant. */
export type MessageRole = 'user' | 'assistant';

/** String-literal view of `FeedbackRatingDTO` so call-sites can pass `'positive'`/`'negative'` directly. */
export type FeedbackRating = `${FeedbackRatingDTO}`;

// ---------------------------------------------------------------------------
// Message blocks — the DTO models blocks as `unknown[]`. The UI needs a
// typed discriminated union to render each block kind.
// ---------------------------------------------------------------------------

export interface TextBlock {
	type: 'text';
	content: string;
}

export interface ThinkingBlock {
	type: 'thinking';
	content: string;
}

export interface SteeringBlock {
	type: 'steering';
	inputId: string;
	content: string;
	mentions?: ManualReferenceDTO[];
}

export interface ToolCallBlock {
	type: 'tool_call';
	toolCallId: string;
	toolName: string;
	toolInput: unknown;
	result?: unknown;
	success?: boolean;
	/**
	 * Optional human-friendly title from the `ToolCallEventDTO`. When present
	 * the UI prefers it over a derived label built from `toolName`.
	 */
	displayText?: string | null;
	iconKey?: string | null;
}

export type MessageBlock =
	| TextBlock
	| ThinkingBlock
	| SteeringBlock
	| ToolCallBlock;

/**
 * UI shape for an assistant or user message. Differs from `MessageSummaryV2DTO`:
 *   • `id` instead of `messageId`
 *   • `createdAt` is a millisecond epoch instead of ISO string
 *   • `blocks` is the typed discriminated union above
 *   • streaming-only fields are excluded (those live in `ConversationStreamState`)
 */
export interface Message {
	id: string;
	executionId?: string;
	role: MessageRole;
	content: string;
	attachments?: MessageAttachment[];
	/** What a user message was sent with: its @-picked resources and the page it came from. */
	context?: MessageContextV2DTO;
	/** Ordered content blocks for structured rendering of assistant replies. */
	blocks?: MessageBlock[];
	/** Suggested follow-up actions returned by the assistant (final message only). */
	actions?: MessageActionDTO[];
	/** Persisted feedback rating — set after user votes and the API confirms. */
	feedbackRating?: FeedbackRating | null;
	/**
	 * Set on client-side rate-limit error messages so the feedback/regenerate
	 * bar (copy/vote/regenerate) is hidden — retrying would just 429 again.
	 */
	isRateLimitError?: boolean;
	/**
	 * Marks an assistant message that represents a failed turn. Drives the
	 * error styling and replaces the feedback bar with a retry affordance.
	 */
	isError?: boolean;
	/** Known backend error code for the failure, when recognised. */
	errorCode?: ErrorCodeDTO;
	/**
	 * Retry semantics for a failed turn — `manual` renders an inline Retry
	 * button on the error bubble; `none`/`auto` render no button.
	 */
	retryAction?: RetryActionDTO;
	createdAt: number;
}

/**
 * UI shape for a conversation. Differs from `ThreadDetailResponseV2DTO`:
 *   • UI-minted `id` (assigned before the server returns a `threadId`)
 *   • `createdAt`/`updatedAt` are ms epochs
 *   • `messages` is the typed `Message[]` above
 */
export interface Conversation {
	id: string;
	/** Keep the draft mounted when a new chat gets its server ID. */
	composerId?: string;
	/** Opaque thread ID assigned by the backend after first message. */
	threadId?: string;
	messages: Message[];
	createdAt: number;
	updatedAt?: number;
	title?: string;
	/** When true, thread is hidden from the main list and shown under Archived. */
	archived?: boolean;
	/**
	 * Set transiently on rehydrate when we restore an empty entry for the
	 * persisted active conversation. Cleared once `fetchThreads` resolves —
	 * either by the entry being overwritten with the server-mapped one, or
	 * by an explicit cleanup pass for ids the server doesn't know. Lets the
	 * UI distinguish "loading the previous thread" from "fresh new chat" so
	 * the skeleton is shown only in the former case.
	 */
	isHydrating?: boolean;
}

// ---------------------------------------------------------------------------
// Streaming-only types — live during an active SSE stream, never persisted.
// No DTO equivalents: these aggregate multiple SSE event DTOs into UI-friendly
// records (e.g. one StreamingToolCall combines a `tool_call` + `tool_result`).
// ---------------------------------------------------------------------------

/** A single tool invocation tracked during streaming. */
export interface StreamingToolCall {
	/** Matches the toolName field in SSE tool_call / tool_result events. */
	toolName: string;
	input: unknown;
	result?: unknown;
	/** True once the corresponding tool_result event has been received. */
	done: boolean;
	/**
	 * Optional human-friendly title from the `ToolCallEventDTO`. When present
	 * the UI prefers it over a derived label built from `toolName`.
	 */
	displayText?: string | null;
	iconKey?: string | null;
}

/**
 * An ordered item in the streaming event timeline.
 * Text and tool calls are interleaved in arrival order so the UI renders
 * them chronologically rather than grouping all tools above all text.
 */
export type StreamingEventItem =
	| ({ kind: 'steering' } & Omit<SteeringBlock, 'type'>)
	| { kind: 'text'; content: string }
	| { kind: 'thinking'; content: string }
	| { kind: 'tool'; toolCall: StreamingToolCall };

/**
 * Per-conversation streaming state. Present in the store's `streams` map only
 * while active. `pendingApproval`/`pendingClarification` are the SSE event
 * DTOs straight from the wire; the persisted summary DTOs (returned by
 * `GET /threads/{id}`) are structurally compatible and are assigned in
 * verbatim during cold-start.
 */
export interface ConversationStreamState {
	isStreaming: boolean;
	executionId?: string;
	inputStatusEventId?: number;
	/** Saved reply to restore when the stream cannot replay its earlier events. */
	replayCheckpoint?: Message;
	nextExecutionId?: string;
	streamingContent: string;
	streamingStatus: string;
	streamingEvents: StreamingEventItem[];
	streamingMessageId: string | null;
	/** Actions sent on the final SSE `message` event (`done: true`). */
	streamingActions: MessageActionDTO[] | null;
	pendingApproval: ApprovalEventDTO | null;
	pendingClarification: ClarificationEventDTO | null;
	/** When the reply began; null when nothing is streaming. */
	startedAt: number | null;
	/** The backend is summarizing earlier messages; the execution keeps running. */
	isCompacting: boolean;
}

export type BuildMessageContext = (
	mentions?: ManualReferenceDTO[],
) => MessageContextV2DTO | undefined;

/** A change to a thread's inputs; `send` starts a message that did not run. */
export type ThreadInputAction =
	| { action: 'create'; input: CreateThreadInputV2DTO }
	| { action: 'edit'; input: ThreadInputDTO; content: string }
	| { action: 'remove' | 'send'; input: ThreadInputDTO };

export type UseSubmitThreadInputReturn = (
	mode: InputModeDTO,
	content: string,
	mentions?: ManualReferenceDTO[],
) => Promise<boolean>;

export interface UseSubmitThreadInputArgs {
	threadId?: string;
	/** The run a new message waits behind; unset while nothing can be submitted. */
	targetRun?: string;
	buildContext: BuildMessageContext;
	/** Threads with a save in flight. */
	saving: RefObject<Set<string>>;
	save: (change: ThreadInputAction) => Promise<boolean>;
}

export interface UseThreadInputsReturn {
	items: ThreadInputDTO[];
	/** False until the thread's first read lands, while `items` is empty. */
	isLoaded: boolean;
	/** The first read of an idle chat is on its way, so messages may be waiting. */
	isChecking: boolean;
	canSubmit: boolean;
	isSaving: boolean;
	error: string | null;
	submit: UseSubmitThreadInputReturn;
	edit: (input: ThreadInputDTO, content: string) => Promise<boolean>;
	remove: (input: ThreadInputDTO) => Promise<boolean>;
	send: (input: ThreadInputDTO) => Promise<boolean>;
}

/** A waiting message being edited in the composer. */
export interface FollowUpEdit {
	inputId: string;
	text: string;
	isSaving: boolean;
	setText: (text: string) => void;
	save: () => Promise<void>;
	cancel: () => void;
}

export interface UseFollowUpEditReturn {
	editing: FollowUpEdit | null;
	start: (input: ThreadInputDTO) => void;
}

export interface UseSendFollowUpReturn {
	sendFollowUp: (text: string) => Promise<boolean>;
	disabledReason: string | null;
}
