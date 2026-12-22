import { type SetStateAction, useCallback } from 'react';

import {
	selectDraft,
	updateDraft,
	useAIAssistantDraftsStore,
} from '../../store/useAIAssistantDraftsStore';
import type { SelectedContextItem, UseComposerDraftReturn } from './types';

/** One chat's unsent message, which outlives the composer showing it. */
export function useComposerDraft(
	conversationId: string,
): UseComposerDraftReturn {
	const { text, selectedContexts } = useAIAssistantDraftsStore((state) =>
		selectDraft(state, conversationId),
	);

	const setText = useCallback(
		(next: string): void =>
			updateDraft(conversationId, (draft) => ({ ...draft, text: next })),
		[conversationId],
	);

	const setSelectedContexts = useCallback(
		(action: SetStateAction<SelectedContextItem[]>): void =>
			updateDraft(conversationId, (draft) => ({
				...draft,
				selectedContexts:
					typeof action === 'function' ? action(draft.selectedContexts) : action,
			})),
		[conversationId],
	);

	return { text, setText, selectedContexts, setSelectedContexts };
}
