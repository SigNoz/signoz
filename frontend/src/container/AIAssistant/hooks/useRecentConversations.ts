import { useMemo } from 'react';

import { useAIAssistantStore } from '../store/useAIAssistantStore';
import { Conversation } from '../types';

/** Chats saved on the server, newest first; unsent drafts don't count. */
export function useRecentConversations(): Conversation[] {
	const conversations = useAIAssistantStore((s) => s.conversations);
	return useMemo(
		() =>
			Object.values(conversations)
				.filter((c) => c.threadId && !c.archived)
				.sort(
					(a, b) => (b.updatedAt ?? b.createdAt) - (a.updatedAt ?? a.createdAt),
				),
		[conversations],
	);
}
