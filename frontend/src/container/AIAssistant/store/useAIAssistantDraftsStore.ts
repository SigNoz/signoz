import { create } from 'zustand';

import type { ComposerDraft } from '../components/ChatInput/types';

interface AIAssistantDraftsState {
	/** Each chat's unsent message, by conversation id; in memory only. */
	drafts: Map<string, ComposerDraft>;
}

const EMPTY_DRAFT: ComposerDraft = { text: '', selectedContexts: [] };

export const useAIAssistantDraftsStore = create<AIAssistantDraftsState>()(
	() => ({ drafts: new Map() }),
);

export function selectDraft(
	{ drafts }: AIAssistantDraftsState,
	conversationId: string,
): ComposerDraft {
	return drafts.get(conversationId) ?? EMPTY_DRAFT;
}

export function updateDraft(
	conversationId: string,
	update: (draft: ComposerDraft) => ComposerDraft,
): void {
	useAIAssistantDraftsStore.setState((state) => ({
		drafts: new Map(state.drafts).set(
			conversationId,
			update(selectDraft(state, conversationId)),
		),
	}));
}

/** Follows a chat whose id changes, as a new one's does on its first send. */
export function moveDraft(fromId: string, toId: string): void {
	useAIAssistantDraftsStore.setState((state) => {
		const drafts = new Map(state.drafts).set(toId, selectDraft(state, fromId));
		drafts.delete(fromId);
		return { drafts };
	});
}

export function clearDrafts(): void {
	useAIAssistantDraftsStore.setState({ drafts: new Map() });
}
