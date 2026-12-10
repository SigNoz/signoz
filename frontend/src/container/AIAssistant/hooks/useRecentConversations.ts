import { useMemo } from 'react';

import { useAIAssistantStore } from '../store/useAIAssistantStore';
import { Conversation } from '../types';

function useSavedConversations(archived: boolean): Conversation[] {
	const conversations = useAIAssistantStore((s) => s.conversations);
	return useMemo(
		() =>
			Object.values(conversations)
				.filter((c) => c.threadId && Boolean(c.archived) === archived)
				.sort(
					(a, b) => (b.updatedAt ?? b.createdAt) - (a.updatedAt ?? a.createdAt),
				),
		[archived, conversations],
	);
}

/** Chats saved on the server, newest first; unsent drafts don't count. */
export function useRecentConversations(): Conversation[] {
	return useSavedConversations(false);
}

/** Archived chats, newest first. */
export function useArchivedConversations(): Conversation[] {
	return useSavedConversations(true);
}
