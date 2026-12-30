import { useCallback, useEffect, useState } from 'react';
import type { ThreadInputDTO } from '@signozhq/noz-client';

import { useComposerDraft } from '../components/ChatInput/useComposerDraft';
import type { UseFollowUpEditReturn, UseThreadInputsReturn } from '../types';
import { isEditable } from '../utils/threadInputs';

interface Draft {
	conversationId: string;
	/** The message as it was when editing began, so a refresh cannot mask a conflict. */
	input: ThreadInputDTO;
	text: string;
	/** The last save was refused, so the next one replaces the latest saved text. */
	isRefused: boolean;
	isSaving: boolean;
}

/** Edits a waiting message in the composer, leaving the unsent draft as it was. */
export function useFollowUpEdit(
	conversationId: string,
	{ items, isLoaded, isSaving, edit }: UseThreadInputsReturn,
): UseFollowUpEditReturn {
	const [draft, setDraft] = useState<Draft | null>(null);
	const { setText: setComposerText } = useComposerDraft(conversationId);
	const active = draft?.conversationId === conversationId ? draft : null;
	const latest = items.find(
		(item) => item.inputId === active?.input.inputId && isEditable(item),
	);

	useEffect(() => {
		// While saving, a missing message may just mean the edit was saved and sent.
		if (!active || latest || !isLoaded || active.isSaving) {
			return;
		}
		// The message was sent or removed meanwhile. Keep what the user typed as a new draft.
		if (active.text.trim() !== active.input.content) {
			setComposerText((text) => [text, active.text].filter(Boolean).join('\n'));
		}
		setDraft(null);
	}, [active, latest, isLoaded, setComposerText]);

	const start = useCallback(
		(input: ThreadInputDTO): void =>
			setDraft({
				conversationId,
				input,
				text: input.content,
				isRefused: false,
				isSaving: false,
			}),
		[conversationId],
	);
	const cancel = useCallback((): void => setDraft(null), []);
	const setText = useCallback(
		(text: string): void =>
			setDraft((current) => current && { ...current, text }),
		[],
	);
	const save = useCallback(async (): Promise<void> => {
		if (!active || !latest || isSaving || !active.text.trim()) {
			return;
		}
		setDraft({ ...active, isSaving: true });
		const isSaved = await edit(
			active.isRefused ? latest : active.input,
			active.text.trim(),
		);
		setDraft((current) => {
			if (current?.input !== active.input) {
				return current;
			}
			return isSaved ? null : { ...current, isRefused: true, isSaving: false };
		});
	}, [active, latest, isSaving, edit]);

	return {
		editing: active && {
			inputId: active.input.inputId,
			text: active.text,
			isSaving,
			setText,
			save,
			cancel,
		},
		start,
	};
}
