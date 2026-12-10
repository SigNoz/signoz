import { useCallback } from 'react';
import { Button } from '@signozhq/ui/button';
import { Popover, usePopoverHandle } from '@signozhq/ui/popover';
import { Typography } from '@signozhq/ui/typography';
import { ChevronDown } from '@signozhq/icons';
import NozHistoryList from 'container/BottomStrip/NozHistory/NozHistoryList';
import { useActiveChatTitle } from 'container/AIAssistant/hooks/useActiveChatTitle';
import { useOpenConversation } from 'container/AIAssistant/hooks/useOpenConversation';
import { useRecentConversations } from 'container/AIAssistant/hooks/useRecentConversations';
import { Conversation } from 'container/AIAssistant/types';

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

interface NozChatSwitcherProps {
	onSelect: (id: string) => void;
}

/** The open chat's title; with saved chats it opens the history to switch. */
function NozChatSwitcher({
	onSelect,
}: NozChatSwitcherProps): JSX.Element | null {
	const title = useActiveChatTitle();
	const recent = useRecentConversations();
	const openConversation = useOpenConversation();
	const switcher = usePopoverHandle();

	const handleSelect = useCallback(
		(conversation: Conversation): void => {
			switcher.close();
			openConversation(conversation.id);
			onSelect(conversation.id);
		},
		[onSelect, openConversation, switcher],
	);

	if (!title) {
		return null;
	}

	return (
		<>
			<span className={styles.separator}>/</span>
			{recent.length === 0 ? (
				<ChatTitle title={title} />
			) : (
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
					width={269}
					aria-label="Switch chat"
					testId="noz-chat-switcher"
				>
					<NozHistoryList conversations={recent} onSelect={handleSelect} />
				</Popover>
			)}
		</>
	);
}

export default NozChatSwitcher;
