import { KeyboardEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@signozhq/ui/button';
import { Input } from '@signozhq/ui/input';
import { Popover, usePopoverHandle } from '@signozhq/ui/popover';
import { Typography } from '@signozhq/ui/typography';
import { ChevronDown } from '@signozhq/icons';
import NozHistoryList from 'container/BottomStrip/NozHistory/NozHistoryList';
import { useActiveChatTitle } from 'container/AIAssistant/hooks/useActiveChatTitle';
import { useOpenConversation } from 'container/AIAssistant/hooks/useOpenConversation';
import {
	useArchivedConversations,
	useRecentConversations,
} from 'container/AIAssistant/hooks/useRecentConversations';
import { useAIAssistantStore } from 'container/AIAssistant/store/useAIAssistantStore';
import { Conversation } from 'container/AIAssistant/types';

import NozChatActions from './NozChatActions';

import styles from './NozChatSwitcher.module.scss';

function ChatTitle({ title }: { title: string }): JSX.Element {
	return (
		<Typography
			variant="paragraph"
			size="base"
			weight="medium"
			color="inherit"
			as="span"
			display="block"
			textOverflow="ellipsis"
			maxWidth={320}
		>
			{title}
		</Typography>
	);
}

interface RenameFieldProps {
	initial: string;
	/** `null` when the rename is cancelled. */
	onDone: (title: string | null) => void;
}

function RenameField({ initial, onDone }: RenameFieldProps): JSX.Element {
	const [value, setValue] = useState(initial);
	const inputRef = useRef<HTMLInputElement>(null);
	// Enter and Escape unmount the field, which would blur it into a second commit.
	const finished = useRef(false);

	useEffect(() => {
		inputRef.current?.focus();
		inputRef.current?.select();
	}, []);

	const finish = (title: string | null): void => {
		if (!finished.current) {
			finished.current = true;
			onDone(title);
		}
	};

	const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>): void => {
		if (e.key === 'Enter') {
			finish(value);
		} else if (e.key === 'Escape') {
			finish(null);
		}
	};

	return (
		<div className={styles.rename}>
			<Input
				ref={inputRef}
				variant="unstyled"
				size="sm"
				noFocusRing
				value={value}
				onChange={(e): void => setValue(e.target.value)}
				onKeyDown={handleKeyDown}
				onBlur={(): void => finish(value)}
				maxLength={80}
				aria-label="Chat name"
				testId="noz-chat-rename"
			/>
		</div>
	);
}

interface NozChatSwitcherProps {
	onSelect: (id: string) => void;
}

/** The open chat's title; with saved chats it opens the history to switch. */
function NozChatSwitcher({
	onSelect,
}: NozChatSwitcherProps): JSX.Element | null {
	const title = useActiveChatTitle();
	const active = useAIAssistantStore((s) =>
		s.activeConversationId ? s.conversations[s.activeConversationId] : undefined,
	);
	const recent = useRecentConversations();
	const archived = useArchivedConversations();
	const archiveConversation = useAIAssistantStore((s) => s.archiveConversation);
	const renameConversation = useAIAssistantStore((s) => s.renameConversation);
	const startNewConversation = useAIAssistantStore(
		(s) => s.startNewConversation,
	);
	const openConversation = useOpenConversation();
	const switcher = usePopoverHandle();
	const [isRenaming, setIsRenaming] = useState(false);

	const handleSelect = useCallback(
		(conversation: Conversation): void => {
			switcher.close();
			openConversation(conversation.id);
			onSelect(conversation.id);
		},
		[onSelect, openConversation, switcher],
	);

	// Moves to the next saved chat, or a new one when it was the last.
	const handleArchive = useCallback((): void => {
		if (!active) {
			return;
		}
		const next = recent.find((c) => c.id !== active.id);
		archiveConversation(active.id);
		if (next) {
			openConversation(next.id);
			onSelect(next.id);
		} else {
			onSelect(startNewConversation());
		}
	}, [
		active,
		archiveConversation,
		onSelect,
		openConversation,
		recent,
		startNewConversation,
	]);

	const handleRenamed = useCallback(
		(newTitle: string | null): void => {
			setIsRenaming(false);
			if (active && newTitle !== null && newTitle.trim() !== active.title) {
				void renameConversation(active.id, newTitle);
			}
		},
		[active, renameConversation],
	);

	if (!title) {
		return null;
	}

	let titleSlot: JSX.Element;
	if (isRenaming) {
		titleSlot = (
			<RenameField initial={active?.title ?? ''} onDone={handleRenamed} />
		);
	} else if (recent.length === 0 && archived.length === 0) {
		titleSlot = <ChatTitle title={title} />;
	} else {
		titleSlot = (
			<Popover
				handle={switcher}
				trigger={
					<Button
						variant="ghost"
						color="secondary"
						size="sm"
						suffix={<ChevronDown size={14} />}
						aria-label={`Switch chat, current: ${title}`}
					>
						<ChatTitle title={title} />
					</Button>
				}
				nativeButton
				side="bottom"
				align="start"
				width="max(269px, var(--anchor-width))"
				aria-label="Switch chat"
				testId="noz-chat-switcher"
			>
				<NozHistoryList
					conversations={recent}
					archived={archived}
					onSelect={handleSelect}
				/>
			</Popover>
		);
	}

	return (
		<>
			<span className={styles.separator}>/</span>
			{titleSlot}
			{active?.threadId && !isRenaming && (
				<span className={styles.actions}>
					<NozChatActions
						conversation={active}
						onRename={(): void => setIsRenaming(true)}
						onArchive={handleArchive}
					/>
				</span>
			)}
		</>
	);
}

export default NozChatSwitcher;
