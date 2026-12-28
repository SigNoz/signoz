import { useCallback, useLayoutEffect, useState } from 'react';
import cx from 'classnames';
import type { ManualReferenceDTO } from '@signozhq/noz-client';

import logEvent from 'api/common/logEvent';

import ChatInput from '../components/ChatInput';
import ConversationSkeleton from '../components/ConversationSkeleton';
import {
	LOADING_THREAD_TOOLTIP,
	PENDING_APPROVAL_TOOLTIP,
	PENDING_CLARIFICATION_TOOLTIP,
	QUEUE_UNAVAILABLE_TOOLTIP,
	STREAM_STOPPING,
} from '../constants';
import { STATUS_LABELS } from '../components/ThreadInputs/constants';
import ThreadInputs from '../components/ThreadInputs/ThreadInputs';
import VirtualizedMessages from '../components/VirtualizedMessages';
import { AIAssistantEvents } from '../events';
import { useAIAssistantAnalyticsContext } from '../hooks/useAIAssistantAnalyticsContext';
import { useSendMessage } from '../hooks/useSendMessage';
import { useFollowUpEdit } from '../hooks/useFollowUpEdit';
import { useThreadInputs } from '../hooks/useThreadInputs';
import { useAIAssistantStore } from '../store/useAIAssistantStore';
import { MessageAttachment } from '../types';
import { useVariant } from '../VariantContext';

import styles from './ConversationView.module.scss';
import { usePageContext } from './usePageContext';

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
	const canInterrupt = useAIAssistantStore((s) => {
		const stream = s.streams[conversationId];
		return (
			Boolean(stream?.executionId) && stream?.streamingStatus !== STREAM_STOPPING
		);
	});
	const isLoadingThread = useAIAssistantStore((s) =>
		s.loadingThreadIds.includes(conversationId),
	);
	const pendingApprovalHere = useAIAssistantStore(
		(s) => s.streams[conversationId]?.pendingApproval ?? null,
	);
	const pendingClarificationHere = useAIAssistantStore(
		(s) => s.streams[conversationId]?.pendingClarification ?? null,
	);
	const sendMessage = useSendMessage();
	const cancelStream = useAIAssistantStore((s) => s.cancelStream);
	const analyticsCtx = useAIAssistantAnalyticsContext(conversationId);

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

	const { page, dismiss, buildContext } = usePageContext();
	const threadInputs = useThreadInputs(
		conversationId,
		isPlayingSnake,
		buildContext,
	);

	const followUpEdit = useFollowUpEdit(conversationId, threadInputs);

	const handleSend = useCallback(
		(
			text: string,
			attachments?: MessageAttachment[],
			mentions?: ManualReferenceDTO[],
		) => {
			const context = buildContext(mentions);
			const hasAuto = Boolean(context?.page);
			const hasManual = Boolean(context?.mentions);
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
			void sendMessage(text, { attachments, context });
		},
		[sendMessage, buildContext, analyticsCtx, pendingClarificationHere],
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
	const hasQueue = threadInputs.items.some(
		({ status }) => STATUS_LABELS[status],
	);
	const inputDisabled = isPlayingSnake;
	const sendDisabled =
		isLoadingThread ||
		threadInputs.isChecking ||
		threadInputs.isSaving ||
		(isStreamingHere && !threadInputs.canSubmit) ||
		Boolean(pendingApprovalHere) ||
		Boolean(pendingClarificationHere);
	const canSend = !inputDisabled && !sendDisabled;
	const handleSuggestedPrompt = useCallback(
		(text: string): void => {
			if (canSend) {
				handleSend(text);
			}
		},
		[canSend, handleSend],
	);
	let inputDisabledTooltip: string | undefined;
	if (isPlayingSnake) {
		inputDisabledTooltip = SNAKE_PLACEHOLDER;
	} else if (isLoadingThread || threadInputs.isChecking) {
		inputDisabledTooltip = LOADING_THREAD_TOOLTIP;
	} else if (pendingApprovalHere) {
		inputDisabledTooltip = PENDING_APPROVAL_TOOLTIP;
	} else if (pendingClarificationHere) {
		inputDisabledTooltip = PENDING_CLARIFICATION_TOOLTIP;
	} else if (threadInputs.isSaving) {
		inputDisabledTooltip = 'Saving your message…';
	} else if (isStreamingHere && !threadInputs.canSubmit) {
		inputDisabledTooltip = QUEUE_UNAVAILABLE_TOOLTIP;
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
						conversationId={conversationId}
						onSend={handleSend}
						disabled
						disabledTooltip={LOADING_THREAD_TOOLTIP}
						page={page}
						onDismissPage={dismiss}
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
				hasQueue={hasQueue}
				onSnakeGameChange={handleSnakeGameChange}
				onSendSuggestedPrompt={handleSuggestedPrompt}
			/>
			<ThreadInputs
				key={`inputs-${conversationId}`}
				inputs={threadInputs}
				edit={followUpEdit}
				canSend={!isStreamingHere && canSend}
			/>
			{showDisclaimer && (
				<div className={disclaimerClass} role="note" aria-live="polite">
					SigNoz AI can make mistakes. Please double-check responses.
				</div>
			)}
			<div className={inputWrapperClass}>
				<ChatInput
					key={`composer-${conversation?.composerId ?? conversationId}`}
					conversationId={conversationId}
					onSend={handleSend}
					onSubmitInput={threadInputs.submit}
					onCancel={canInterrupt ? handleCancel : undefined}
					disabled={inputDisabled}
					sendDisabled={sendDisabled}
					disabledTooltip={inputDisabledTooltip}
					placeholder={isPlayingSnake ? SNAKE_PLACEHOLDER : undefined}
					focusRequest={inputFocusRequest}
					isStreaming={isStreamingHere}
					canQueue={threadInputs.canSubmit}
					edit={followUpEdit.editing}
					streamStartedAt={streamStartedAt}
					showNozPeek={
						messages.length === 0 && !isStreamingHere && !threadInputs.items.length
					}
					page={page}
					onDismissPage={dismiss}
				/>
			</div>
		</div>
	);
}
