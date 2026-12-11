import { useCallback } from 'react';
import { useCopyToClipboard } from 'react-use';
import { Button } from '@signozhq/ui/button';
import { Dropdown, type DropdownItemType } from '@signozhq/ui/dropdown';
import { toast } from '@signozhq/ui/toast';
import {
	Archive,
	ArchiveRestore,
	Ellipsis,
	Link,
	Pencil,
} from '@signozhq/icons';
import ROUTES from 'constants/routes';
import { useAIAssistantStore } from 'container/AIAssistant/store/useAIAssistantStore';
import { Conversation } from 'container/AIAssistant/types';
import { getAbsoluteUrl } from 'utils/basePath';

interface NozChatActionsProps {
	conversation: Conversation;
	onRename: () => void;
	onArchive: () => void;
}

/** Rename, copy link and archive or restore for the open chat. */
function NozChatActions({
	conversation,
	onRename,
	onArchive,
}: NozChatActionsProps): JSX.Element {
	const restoreConversation = useAIAssistantStore((s) => s.restoreConversation);
	const [, copyToClipboard] = useCopyToClipboard();

	const handleCopyLink = useCallback((): void => {
		const id = conversation.threadId ?? conversation.id;
		copyToClipboard(
			getAbsoluteUrl(ROUTES.AI_ASSISTANT.replace(':conversationId', id)),
		);
		toast.success('Conversation link copied to clipboard');
	}, [conversation.threadId, conversation.id, copyToClipboard]);

	const items: DropdownItemType[] = [
		{
			type: 'item',
			value: 'rename',
			label: 'Rename',
			prefix: <Pencil size={14} />,
			onClick: onRename,
		},
		{
			type: 'item',
			value: 'copy-link',
			label: 'Copy link',
			prefix: <Link size={14} />,
			onClick: handleCopyLink,
		},
		{ type: 'separator', value: 'divider' },
		conversation.archived
			? {
					type: 'item',
					value: 'restore',
					label: 'Restore',
					prefix: <ArchiveRestore size={14} />,
					onClick: (): void => restoreConversation(conversation.id),
				}
			: {
					type: 'item',
					value: 'archive',
					label: 'Archive',
					prefix: <Archive size={14} />,
					danger: true,
					onClick: onArchive,
				},
	];

	return (
		<Dropdown
			items={items}
			nativeButton
			side="bottom"
			align="start"
			testId="noz-chat-actions"
		>
			<Button
				variant="ghost"
				color="secondary"
				size="sm"
				icon
				aria-label="Chat actions"
			>
				<Ellipsis size={14} />
			</Button>
		</Dropdown>
	);
}

export default NozChatActions;
