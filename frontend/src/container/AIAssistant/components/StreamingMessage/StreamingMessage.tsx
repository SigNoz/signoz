import React, { useMemo, useState } from 'react';
import cx from 'classnames';
import remarkGfm from 'remark-gfm';

import type {
	ApprovalEventDTO,
	ClarificationEventDTO,
} from '@signozhq/noz-client';

import { STREAM_STOPPING } from '../../constants';
import { useVariant } from '../../VariantContext';
import { StreamingEventItem } from '../../types';
import ActivityGroup, { ActivityItem } from '../ActivityGroup';
import ActivityStep from '../ActivityStep/ActivityStep';
import ApprovalCard from '../ApprovalCard';
import { RichCodeBlock } from '../blocks';
import MarkdownExternalLink from '../MarkdownExternalLink/MarkdownExternalLink';
import MarkdownTable from '../MarkdownTable/MarkdownTable';
import ClarificationForm from '../ClarificationForm';
import TypingText from '../TypingText/TypingText';
import { COMPACTING_LABEL } from './constants';

import messageStyles from '../MessageBubble/MessageBubble.module.scss';
import SteeringMessage from '../MessageBubble/SteeringMessage';
import styles from './StreamingMessage.module.scss';

function SmartPre({ children }: { children?: React.ReactNode }): JSX.Element {
	const childArr = React.Children.toArray(children);
	if (childArr.length === 1) {
		const child = childArr[0];
		if (React.isValidElement(child) && child.type !== 'code') {
			return <>{child}</>;
		}
	}
	return <pre>{children}</pre>;
}

const MD_PLUGINS = [remarkGfm];
const MD_COMPONENTS = {
	code: RichCodeBlock,
	pre: SmartPre,
	a: MarkdownExternalLink,
	table: MarkdownTable,
};

type RenderGroup =
	| Extract<StreamingEventItem, { kind: 'steering' }>
	| { kind: 'text'; id: string; content: string }
	| {
			kind: 'activity';
			id: string;
			items: ActivityItem[];
			isTrailing: boolean;
	  };

/**
 * Partition the streaming event timeline into render groups: runs of
 * consecutive thinking/tool events fold into a single activity group, text
 * events stay standalone. The last group is flagged as trailing so the
 * caller can drive a "live" indicator on it.
 *
 * Invariant: once a group exists at a given array index, later events only
 * extend its `items` — they never shrink the array or re-key existing
 * groups. That keeps each ActivityGroup React instance stable across
 * re-renders, so a step's opened detail survives the events that follow.
 * The id fields below piggyback on that invariant: each event's position in
 * `events` is stable, so the derived id stays stable across re-renders.
 */
function groupStreamingEvents(events: StreamingEventItem[]): RenderGroup[] {
	const groups: RenderGroup[] = [];
	events.forEach((event, i) => {
		if (event.kind === 'steering') {
			groups.push(event);
			return;
		}
		if (event.kind === 'text') {
			groups.push({ kind: 'text', id: `text-${i}`, content: event.content });
			return;
		}
		const item: ActivityItem =
			event.kind === 'thinking'
				? { id: `t-${i}`, kind: 'thinking', content: event.content }
				: { id: `c-${i}`, kind: 'tool', toolCall: event.toolCall };
		const last = groups[groups.length - 1];
		if (last?.kind === 'activity') {
			last.items.push(item);
		} else {
			groups.push({
				kind: 'activity',
				id: `a-${i}`,
				items: [item],
				isTrailing: false,
			});
		}
	});
	const last = groups[groups.length - 1];
	if (last?.kind === 'activity') {
		last.isTrailing = true;
	}
	return groups;
}

/** Human-readable labels for execution status codes shown before any events arrive. */
const STATUS_LABEL: Record<string, string> = {
	queued: 'Queued…',
	running: 'Thinking…',
	[STREAM_STOPPING]: 'Stopping…',
	awaiting_approval: 'Waiting for your approval…',
	awaiting_clarification: 'Waiting for your input…',
	resumed: 'Resumed…',
};

function TypingDots(): JSX.Element {
	return (
		<span className={messageStyles.typingIndicator} data-testid="ai-typing-dots">
			<span />
			<span />
			<span />
		</span>
	);
}

interface StreamingMessageProps {
	conversationId: string;
	/** Ordered timeline of text and tool-call events in arrival order. */
	events: StreamingEventItem[];
	status?: string;
	isCompacting?: boolean;
	pendingApproval?: ApprovalEventDTO | null;
	pendingClarification?: ClarificationEventDTO | null;
}

export default function StreamingMessage({
	conversationId,
	events,
	status = '',
	isCompacting = false,
	pendingApproval = null,
	pendingClarification = null,
}: StreamingMessageProps): JSX.Element {
	const variant = useVariant();
	const isCompact = variant === 'panel';
	const statusLabel = STATUS_LABEL[status] ?? '';
	const isEmpty =
		events.length === 0 && !pendingApproval && !pendingClarification;
	const isAwaitingOutput = isEmpty && !isCompacting;
	const isWaitingOnUser = Boolean(pendingApproval || pendingClarification);

	const messageClass = cx(messageStyles.message, messageStyles.assistant, {
		[messageStyles.compact]: isCompact,
	});
	// Same frame as a finished reply, so nothing moves when the stream commits.
	const bodyClass = cx(messageStyles.body, styles.body, {
		[messageStyles.compact]: isCompact,
		[messageStyles.fullPage]: variant === 'page',
	});

	// Recompute groups only when the events array identity changes. The
	// streaming reducer pushes new entries into the same array reference
	// once per tick, so this naturally invalidates as events arrive.
	const groups = useMemo(() => groupStreamingEvents(events), [events]);
	const [resumedGroupCount, setResumedGroupCount] = useState(groups.length);
	// A retry starts the reply over, so nothing in it is resumed.
	if (groups.length === 0 && resumedGroupCount > 0) {
		setResumedGroupCount(0);
	}

	return (
		<div className={messageClass} data-testid="streaming-message">
			<div className={bodyClass}>
				<div className={cx(messageStyles.bubble, styles.bubble)}>
					{/* Pre-output indicator — only before any events arrive. */}
					{isAwaitingOutput && statusLabel && (
						<div className={styles.statusStep} data-testid="ai-streaming-status">
							<ActivityStep title={statusLabel} isLive />
						</div>
					)}
					{isAwaitingOutput && !statusLabel && <TypingDots />}

					{/* Runs of consecutive thinking + tool events collapse into a
				    single ActivityGroup; text events render inline between
				    them. The trailing group is "live" while streaming is
				    active and not blocked on the user. */}
					{groups.map((group, index) => {
						if (group.kind === 'steering') {
							return <SteeringMessage key={group.inputId} {...group} />;
						}
						if (group.kind === 'text') {
							return (
								<TypingText
									key={group.id}
									animate={!isWaitingOnUser && index === groups.length - 1}
									isResumed={index < resumedGroupCount}
									className={messageStyles.markdown}
									remarkPlugins={MD_PLUGINS}
									components={MD_COMPONENTS}
								>
									{group.content}
								</TypingText>
							);
						}
						const groupIsLive = group.isTrailing && !isWaitingOnUser && !isCompacting;
						return (
							<ActivityGroup key={group.id} items={group.items} isLive={groupIsLive} />
						);
					})}

					{!isWaitingOnUser &&
						!isCompacting &&
						groups[groups.length - 1]?.kind === 'steering' && <TypingDots />}

					{isCompacting && (
						<div
							className={styles.statusStep}
							data-testid="ai-compacting-status"
							aria-hidden
						>
							<ActivityStep title={COMPACTING_LABEL} isLive />
						</div>
					)}

					{/* Approval / clarification cards appended after any streamed text */}
					{pendingApproval && (
						<ApprovalCard
							conversationId={conversationId}
							approval={pendingApproval}
						/>
					)}
					{pendingClarification && (
						<ClarificationForm
							conversationId={conversationId}
							clarification={pendingClarification}
						/>
					)}
				</div>
				{/* Always mounted: screen readers announce only changes inside an existing region. */}
				<output className={styles.srOnly} data-testid="ai-compacting-announcement">
					{isCompacting && COMPACTING_LABEL}
				</output>
			</div>
		</div>
	);
}
