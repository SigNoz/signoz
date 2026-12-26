import { memo, useCallback, useMemo, useRef, useState } from 'react';
import VirtualList from 'components/VirtualList/VirtualList';
import type { VirtualListHandle } from 'components/VirtualList/types';
import cx from 'classnames';
import { Button } from '@signozhq/ui/button';
import { ArrowDown } from '@signozhq/icons';

import type {
	ApprovalEventDTO,
	ClarificationEventDTO,
} from '@signozhq/noz-client';
import logEvent from 'api/common/logEvent';

import { AIAssistantEvents } from '../../events';
import { useAIAssistantAnalyticsContext } from '../../hooks/useAIAssistantAnalyticsContext';
import { useAIAssistantStore } from '../../store/useAIAssistantStore';
import { Message, StreamingEventItem } from '../../types';
import { useVariant } from '../../VariantContext';
import MessageBubble from '../MessageBubble';
import StreamingMessage from '../StreamingMessage';

import EmptyState from './EmptyState/EmptyState';
import styles from './VirtualizedMessages.module.scss';
import { AT_BOTTOM_THRESHOLD_PX } from './constants';
import { useScrollToSentMessage } from './useScrollToSentMessage';

const EMPTY_EVENTS: StreamingEventItem[] = [];
const ESTIMATED_MESSAGE_HEIGHT = 200;
// Measures rows before they scroll in, so size corrections stay off-screen.
const MESSAGES_AHEAD = 5;
const LATEST = { index: 'LAST', align: 'end' } as const;
/** Stands in the list for the reply being written, after the messages. */
const STREAMING_SLOT = null;

interface MessageRowProps {
	className: string;
	message: Message;
	isLastAssistant: boolean;
	canRegenerate: boolean;
	onRegenerate: (messageId: string) => void;
	onRetry: () => void;
}

// Memoized so earlier replies stay put while the list re-renders.
const MessageRow = memo(function MessageRow({
	className,
	message,
	isLastAssistant,
	canRegenerate,
	onRegenerate,
	onRetry,
}: MessageRowProps): JSX.Element {
	const canAct = isLastAssistant && canRegenerate;
	return (
		<div className={className}>
			<MessageBubble
				message={message}
				onRegenerate={canAct ? (): void => onRegenerate(message.id) : undefined}
				onRetry={canAct && message.isError ? onRetry : undefined}
				isLastAssistant={isLastAssistant}
			/>
		</div>
	);
});

interface StreamingRowProps {
	className: string;
	conversationId: string;
	pendingApproval: ApprovalEventDTO | null;
	pendingClarification: ClarificationEventDTO | null;
}

// Reads the reply as it streams, so only this row re-renders on each chunk.
function StreamingRow({
	className,
	conversationId,
	pendingApproval,
	pendingClarification,
}: StreamingRowProps): JSX.Element {
	const streamingStatus = useAIAssistantStore(
		(s) => s.streams[conversationId]?.streamingStatus ?? '',
	);
	const streamingEvents = useAIAssistantStore(
		(s) => s.streams[conversationId]?.streamingEvents ?? EMPTY_EVENTS,
	);
	return (
		<div className={className}>
			<StreamingMessage
				conversationId={conversationId}
				events={streamingEvents}
				status={streamingStatus}
				pendingApproval={pendingApproval}
				pendingClarification={pendingClarification}
			/>
		</div>
	);
}

interface VirtualizedMessagesProps {
	conversationId: string;
	messages: Message[];
	isStreaming: boolean;
	/**
	 * Called when a user clicks an empty-state suggested prompt. Routed
	 * through the parent so analytics (Message sent) fire with the same
	 * page/mode/context attribution as a normal send.
	 */
	onSendSuggestedPrompt: (text: string) => void;
	/** A Snake game on the empty state's dot grid started or ended. */
	onSnakeGameChange?: (isPlaying: boolean) => void;
}

export default function VirtualizedMessages({
	conversationId,
	messages,
	isStreaming,
	onSendSuggestedPrompt,
	onSnakeGameChange,
}: VirtualizedMessagesProps): JSX.Element {
	const regenerateAssistantMessage = useAIAssistantStore(
		(s) => s.regenerateAssistantMessage,
	);
	const retryAssistantMessage = useAIAssistantStore(
		(s) => s.retryAssistantMessage,
	);
	const { threadId } = useAIAssistantAnalyticsContext(conversationId);
	const pendingApproval = useAIAssistantStore(
		(s) => s.streams[conversationId]?.pendingApproval ?? null,
	);
	const pendingClarification = useAIAssistantStore(
		(s) => s.streams[conversationId]?.pendingClarification ?? null,
	);

	const listRef = useRef<VirtualListHandle>(null);
	const [isAtBottom, setIsAtBottom] = useState(true);
	useScrollToSentMessage(listRef, messages);
	const jumpToLatest = useCallback((): void => {
		listRef.current?.scrollToIndex({ ...LATEST, behavior: 'smooth' });
	}, []);
	const isFullPage = useVariant() === 'page';

	const handleRegenerate = useCallback(
		(messageId: string): void => {
			if (isStreaming) {
				return;
			}
			void logEvent(AIAssistantEvents.RegenerateClicked, {
				messageId,
				threadId,
			});
			void regenerateAssistantMessage(conversationId, messageId);
		},
		[conversationId, isStreaming, regenerateAssistantMessage, threadId],
	);

	const handleRetry = useCallback((): void => {
		if (isStreaming) {
			return;
		}
		void logEvent(AIAssistantEvents.RetryClicked, { threadId });
		void retryAssistantMessage(conversationId);
	}, [conversationId, isStreaming, retryAssistantMessage, threadId]);

	const showStreamingSlot =
		isStreaming || Boolean(pendingApproval) || Boolean(pendingClarification);
	const rows = useMemo<Array<Message | typeof STREAMING_SLOT>>(
		() => (showStreamingSlot ? [...messages, STREAMING_SLOT] : messages),
		[messages, showStreamingSlot],
	);
	const lastAssistantIndex = messages
		.map((m) => m.role)
		.lastIndexOf('assistant');

	const renderRow = (
		index: number,
		message: Message | typeof STREAMING_SLOT,
	): JSX.Element => {
		const rowClass = cx(styles.row, {
			[styles.fullPage]: isFullPage,
			[styles.first]: index === 0,
			[styles.last]: index === rows.length - 1,
		});
		if (message) {
			return (
				<MessageRow
					className={rowClass}
					message={message}
					isLastAssistant={index === lastAssistantIndex}
					canRegenerate={!showStreamingSlot}
					onRegenerate={handleRegenerate}
					onRetry={handleRetry}
				/>
			);
		}
		return (
			<StreamingRow
				className={rowClass}
				conversationId={conversationId}
				pendingApproval={pendingApproval}
				pendingClarification={pendingClarification}
			/>
		);
	};

	const isEmptyState = messages.length === 0 && !showStreamingSlot;

	if (isEmptyState) {
		return (
			<EmptyState
				onSendSuggestedPrompt={onSendSuggestedPrompt}
				onSnakeGameChange={onSnakeGameChange}
			/>
		);
	}

	return (
		<div className={styles.thread}>
			<VirtualList
				ref={listRef}
				className={styles.messages}
				data-testid="ai-assistant-messages"
				data={rows}
				itemContent={renderRow}
				estimatedItemSize={ESTIMATED_MESSAGE_HEIGHT}
				overscan={MESSAGES_AHEAD}
				// End-aligned: a short thread shows from its first message, a long one opens on the latest.
				initialLocation={LATEST}
				atBottomThreshold={AT_BOTTOM_THRESHOLD_PX}
				onAtBottomChange={setIsAtBottom}
			/>
			{!isAtBottom && (
				<div className={styles.latest}>
					<Button
						variant="solid"
						color="secondary"
						size="sm"
						prefix={<ArrowDown size={14} />}
						onClick={jumpToLatest}
						testId="ai-assistant-latest"
					>
						<span className={cx({ [styles.latestStreaming]: isStreaming })}>
							Latest
						</span>
					</Button>
				</div>
			)}
		</div>
	);
}
