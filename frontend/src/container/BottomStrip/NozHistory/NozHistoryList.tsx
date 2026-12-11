import { ChangeEvent, useMemo, useRef, useState } from 'react';
import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';
import { useAIAssistantStore } from 'container/AIAssistant/store/useAIAssistantStore';
import { Conversation } from 'container/AIAssistant/types';
import { formatRelativeTime } from 'container/AIAssistant/utils/formatRelativeTime';
import {
	ConversationGroup,
	groupByDate,
} from 'container/AIAssistant/utils/groupByDate';

import styles from './NozHistory.module.scss';

const UNTITLED = 'New conversation';

interface HistoryRowProps {
	conversation: Conversation;
	isActive: boolean;
	onSelect: (conversation: Conversation) => void;
}

function HistoryRow({
	conversation,
	isActive,
	onSelect,
}: HistoryRowProps): JSX.Element {
	const hasUnreadReply = useAIAssistantStore((s) =>
		s.unreadReplyIds.includes(conversation.id),
	);
	const title = conversation.title ?? UNTITLED;

	return (
		<Button
			variant="ghost"
			color="secondary"
			size="md"
			suffix={
				<span className={styles.meta}>
					{hasUnreadReply && (
						<span className={styles.dot} data-testid="noz-history-item-unread" />
					)}
					<span className={styles.time}>
						{formatRelativeTime(conversation.updatedAt ?? conversation.createdAt)}
					</span>
				</span>
			}
			onClick={(): void => onSelect(conversation)}
			aria-label={hasUnreadReply ? `Noz replied in ${title}` : undefined}
			aria-current={isActive || undefined}
			data-active={isActive || undefined}
			data-thread-id={conversation.threadId}
			testId="noz-history-item"
		>
			{title}
		</Button>
	);
}

interface NozHistoryListProps {
	conversations: Conversation[];
	/** Listed under their own heading at the foot; omit to leave them out. */
	archived?: Conversation[];
	onSelect: (conversation: Conversation) => void;
}

function NozHistoryList({
	conversations,
	archived = [],
	onSelect,
}: NozHistoryListProps): JSX.Element {
	const [query, setQuery] = useState('');
	const trimmedQuery = query.trim();
	const contentRef = useRef<HTMLDivElement>(null);
	const [searchHeight, setSearchHeight] = useState<number>();
	const activeConversationId = useAIAssistantStore(
		(s) => s.activeConversationId,
	);

	// Searching keeps the height the list opened at, so the search field doesn't move.
	const handleQueryChange = (e: ChangeEvent<HTMLInputElement>): void => {
		if (!trimmedQuery && e.target.value.trim()) {
			setSearchHeight(contentRef.current?.offsetHeight);
		}
		setQuery(e.target.value);
	};

	const groups = useMemo((): ConversationGroup[] => {
		const needle = trimmedQuery.toLowerCase();
		const matches = (c: Conversation): boolean =>
			(c.title ?? UNTITLED).toLowerCase().includes(needle);
		const archivedMatches = archived.filter(matches);
		return [
			...groupByDate(conversations.filter(matches)),
			...(archivedMatches.length > 0
				? [{ label: 'Archived', items: archivedMatches }]
				: []),
		];
	}, [archived, conversations, trimmedQuery]);

	return (
		<div
			ref={contentRef}
			className={styles.content}
			style={trimmedQuery ? { height: searchHeight } : undefined}
		>
			<div className={styles.search}>
				<Input
					type="text"
					variant="unstyled"
					value={query}
					onChange={handleQueryChange}
					placeholder="Search…"
					aria-label="Search conversations"
					testId="noz-history-search"
				/>
			</div>
			<div className={styles.list}>
				{groups.length > 0 ? (
					groups.map(({ label, items }) => (
						<div key={label} className={styles.group}>
							<div className={styles.label}>{label}</div>
							{items.map((conversation) => (
								<HistoryRow
									key={conversation.id}
									conversation={conversation}
									isActive={conversation.id === activeConversationId}
									onSelect={onSelect}
								/>
							))}
						</div>
					))
				) : (
					<div className={styles.empty} data-testid="noz-history-empty">
						No conversations match “{trimmedQuery}”
					</div>
				)}
			</div>
		</div>
	);
}

export default NozHistoryList;
