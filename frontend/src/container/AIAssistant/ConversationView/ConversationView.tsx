import {
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useState,
} from 'react';
import cx from 'classnames';
import { useAppLocation } from 'lib/router/useAppLocation';

import logEvent from 'api/common/logEvent';

import ChatInput, { autoContextKey } from '../components/ChatInput';
import ConversationSkeleton from '../components/ConversationSkeleton';
import ThreadInputs from '../components/ThreadInputs/ThreadInputs';
import VirtualizedMessages from '../components/VirtualizedMessages';
import { AIAssistantEvents } from '../events';
import { getAutoContexts } from '../getAutoContexts';
import { useAIAssistantAnalyticsContext } from '../hooks/useAIAssistantAnalyticsContext';
import { useThreadInputs } from '../hooks/useThreadInputs';
import { useAIAssistantStore } from '../store/useAIAssistantStore';
import { MessageAttachment } from '../types';
import { MessageContext } from '../../../api/ai-assistant/chat';
import { useVariant } from '../VariantContext';

import styles from './ConversationView.module.scss';

const SNAKE_PLACEHOLDER = 'Playing Snake · Esc to quit';

interface ConversationViewProps {
	conversationId: string;
}

export default function ConversationView({
	conversationId,
}: ConversationViewProps): JSX.Element {
	const variant = useVariant();
	const isCompact = variant === 'panel';
	const isFullPage = variant === 'page';
	const location = useAppLocation();

	const [isPlayingSnake, setIsPlayingSnake] = useState(false);
	const [inputFocusRequest, setInputFocusRequest] = useState(0);
	const handleSnakeGameChange = useCallback((isPlaying: boolean): void => {
		setIsPlayingSnake(isPlaying);
		if (!isPlaying) {
			setInputFocusRequest((n) => n + 1);
		}
	}, []);

	const conversation = useAIAssistantStore(
		(s) => s.conversations[conversationId],
	);
	const isStreamingHere = useAIAssistantStore(
		(s) => s.streams[conversationId]?.isStreaming ?? false,
	);
	const isLoadingThread = useAIAssistantStore((s) =>
		s.loadingThreadIds.includes(conversationId),
	);
	const pendingApprovalHere = useAIAssistantStore(
		(s) => s.streams[conversationId]?.pendingApproval ?? null,
	);
	const pendingClarificationHere = useAIAssistantStore(
		(s) => s.streams[conversationId]?.pendingClarification ?? null,
	);
	const sendMessage = useAIAssistantStore((s) => s.sendMessage);
	const cancelStream = useAIAssistantStore((s) => s.cancelStream);
	const analyticsCtx = useAIAssistantAnalyticsContext(conversationId);
	const threadInputs = useThreadInputs(conversationId, isPlayingSnake);

	const hasUnreadReply = useAIAssistantStore((s) =>
		s.unreadReplyIds.includes(conversationId),
	);
	const markReplyRead = useAIAssistantStore((s) => s.markReplyRead);
	// Layout effect: clears before paint, so the strip tab never flashes for an on-screen reply.
	useLayoutEffect(() => {
		if (hasUnreadReply) {
			markReplyRead(conversationId);
		}
	}, [hasUnreadReply, conversationId, markReplyRead]);

	// Auto-derived contexts come from the route the user is currently looking
	// at (dashboard detail, service metrics, an explorer, …). Skip when the
	// user is on the standalone AI Assistant page — there's no "underlying"
	// page context to attach. ChatInput renders these as chips and merges
	// them with the user's `@`-mention picks before invoking onSend.
	const allAutoContexts = useMemo(
		() =>
			variant === 'page'
				? []
				: getAutoContexts(location.pathname, location.search),
		[variant, location.pathname, location.search],
	);

	// User-dismissed auto-context entries. Reset whenever the URL changes —
	// dismissals are scoped to "this page", not the whole conversation.
	const [dismissedAutoKeys, setDismissedAutoKeys] = useState<Set<string>>(
		() => new Set(),
	);
	useEffect(() => {
		setDismissedAutoKeys(new Set());
	}, [location.pathname, location.search]);

	const autoContexts = useMemo(
		() =>
			allAutoContexts.filter((ctx) => !dismissedAutoKeys.has(autoContextKey(ctx))),
		[allAutoContexts, dismissedAutoKeys],
	);

	const handleDismissAutoContext = useCallback((key: string): void => {
		setDismissedAutoKeys((prev) => {
			const next = new Set(prev);
			next.add(key);
			return next;
		});
	}, []);

	const handleSend = useCallback(
		(
			text: string,
			attachments?: MessageAttachment[],
			contexts?: MessageContext[],
		) => {
			const hasAuto = contexts?.some((c) => c.source === 'auto') ?? false;
			const hasManual = contexts?.some((c) => c.source === 'mention') ?? false;
			let contextType: 'manual' | 'auto' | 'both' | undefined;
			if (hasAuto && hasManual) {
				contextType = 'both';
			} else if (hasAuto) {
				contextType = 'auto';
			} else if (hasManual) {
				contextType = 'manual';
			}
			void logEvent(AIAssistantEvents.MessageSent, {
				...analyticsCtx,
				queryLength: text.length,
				hasContext: hasAuto || hasManual,
				contextType,
				respondingToClarification: Boolean(pendingClarificationHere),
			});
			void sendMessage(text, attachments, contexts);
		},
		[sendMessage, analyticsCtx, pendingClarificationHere],
	);

	// When the current reply began, kept with the stream so a reopened view carries on from it.
	const streamStartedAt = useAIAssistantStore((s) => {
		const stream = s.streams[conversationId];
		return stream?.isStreaming ? stream.startedAt : null;
	});

	const handleCancel = useCallback(() => {
		void logEvent(AIAssistantEvents.CancelClicked, {
			threadId: analyticsCtx.threadId,
			secondsSinceStart:
				streamStartedAt !== null
					? Math.round((Date.now() - streamStartedAt) / 1000)
					: null,
		});
		cancelStream(conversationId);
	}, [cancelStream, conversationId, analyticsCtx.threadId, streamStartedAt]);

	const messages = conversation?.messages ?? [];
	const showDisclaimer = messages.length > 0;
	const inputDisabled = isPlayingSnake || isLoadingThread;
	const sendDisabled =
		threadInputs.isSaving ||
		(isStreamingHere && !threadInputs.canSubmit) ||
		Boolean(pendingApprovalHere) ||
		Boolean(pendingClarificationHere);
	let inputDisabledTooltip: string | undefined;
	if (isPlayingSnake) {
		inputDisabledTooltip = SNAKE_PLACEHOLDER;
	} else if (isLoadingThread) {
		inputDisabledTooltip = 'Wait for the conversation to load';
	} else if (pendingApprovalHere) {
		inputDisabledTooltip = 'Approve or reject the pending action first';
	} else if (pendingClarificationHere) {
		inputDisabledTooltip = 'Answer the pending question first';
	} else if (threadInputs.isSaving) {
		inputDisabledTooltip = 'Saving your message…';
	} else if (isStreamingHere && !threadInputs.canSubmit) {
		inputDisabledTooltip = 'Noz can’t queue this message yet';
	}

	const conversationClass = cx(styles.conversation, {
		[styles.fullPage]: isFullPage,
	});
	const inputWrapperClass = cx(styles.inputWrapper, {
		[styles.compact]: isCompact,
		[styles.fullPage]: isFullPage,
	});
	const disclaimerClass = cx(styles.disclaimer, {
		[styles.compact]: isCompact,
	});

	// Cover the gap between rehydrate (empty primed entry) and the first
	// loadThread response. `isHydrating` is set on the rehydrated conversation
	// and cleared once fetchThreads resolves; `isLoadingThread` covers the
	// per-thread fetch that follows. Together they keep the skeleton visible
	// for persisted chats without flashing it on freshly-created ones.
	const isHydrating = Boolean(conversation?.isHydrating);
	if ((isLoadingThread || isHydrating) && messages.length === 0) {
		return (
			<div className={conversationClass}>
				<ConversationSkeleton />
				<div className={inputWrapperClass}>
					<ChatInput
						key={conversationId}
						onSend={handleSend}
						disabled
						disabledTooltip="Wait for the conversation to load"
						autoContexts={autoContexts}
						onDismissAutoContext={handleDismissAutoContext}
					/>
				</div>
			</div>
		);
	}

	return (
		<div className={conversationClass} data-testid="ai-conversation-view">
			<VirtualizedMessages
				key={conversationId}
				conversationId={conversationId}
				messages={messages}
				isStreaming={isStreamingHere}
				onSnakeGameChange={handleSnakeGameChange}
				onSendSuggestedPrompt={(text): void => {
					if (inputDisabled || sendDisabled) {
						return;
					}
					const contexts = autoContexts.length > 0 ? autoContexts : undefined;
					if (isStreamingHere) {
						void threadInputs.submit('queue', text, contexts);
					} else {
						handleSend(text, undefined, contexts);
					}
				}}
			/>
			{showDisclaimer && (
				<div className={disclaimerClass} role="note" aria-live="polite">
					SigNoz AI can make mistakes. Please double-check responses.
				</div>
			)}
			<div className={inputWrapperClass}>
				<ThreadInputs
					key={conversationId}
					inputs={threadInputs}
					canSend={!isStreamingHere && !inputDisabled && !sendDisabled}
				/>
				<ChatInput
					key={`composer-${conversationId}`}
					onSend={handleSend}
					onSubmitInput={threadInputs.submit}
					canSteer={threadInputs.canSteer}
					onCancel={handleCancel}
					disabled={inputDisabled}
					sendDisabled={sendDisabled}
					disabledTooltip={inputDisabledTooltip}
					placeholder={isPlayingSnake ? SNAKE_PLACEHOLDER : undefined}
					focusRequest={inputFocusRequest}
					isStreaming={isStreamingHere}
					streamStartedAt={streamStartedAt}
					showNozPeek={
						messages.length === 0 && !isStreamingHere && !threadInputs.items.length
					}
					autoContexts={autoContexts}
					onDismissAutoContext={handleDismissAutoContext}
				/>
			</div>
		</div>
	);
}
