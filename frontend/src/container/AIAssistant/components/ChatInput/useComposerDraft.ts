import { type SetStateAction, useCallback } from 'react';

import {
	selectDraft,
	updateDraft,
	useAIAssistantDraftsStore,
} from '../../store/useAIAssistantDraftsStore';
import type { SelectedContextItem, UseComposerDraftReturn } from './types';

export function useComposerDraft(
	conversationId: string,
): UseComposerDraftReturn {
	const { text, selectedContexts } = useAIAssistantDraftsStore((state) =>
		selectDraft(state, conversationId),
	);

	const setText = useCallback(
		(action: SetStateAction<string>): void =>
			updateDraft(conversationId, (draft) => ({
				...draft,
				text: typeof action === 'function' ? action(draft.text) : action,
			})),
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
