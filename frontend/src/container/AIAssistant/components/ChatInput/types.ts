import type { Dispatch, SetStateAction } from 'react';
import type {
	ContextTargetRefDTO,
	KnownAssistantSurfaceDTO,
} from '@signozhq/noz-client';

import type { ContextCategory } from './contextPicker';

/** A resource picked with `@` for the next message. */
export interface SelectedContextItem {
	category: ContextCategory;
	entityId: string;
	value: string;
}

/** The page the next message carries, as its pill shows it. */
export interface PagePill {
	surface: KnownAssistantSurfaceDTO;
	root: ContextTargetRefDTO | null;
}

/** What the composer holds until Send. */
export interface ComposerDraft {
	text: string;
	selectedContexts: SelectedContextItem[];
}

export interface UseComposerDraftReturn extends ComposerDraft {
	setText: (text: string) => void;
	setSelectedContexts: Dispatch<SetStateAction<SelectedContextItem[]>>;
}
