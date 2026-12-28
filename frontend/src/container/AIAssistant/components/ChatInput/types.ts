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

export interface UseComposerDraftReturn {
	text: string;
	setText: Dispatch<SetStateAction<string>>;
	selectedContexts: SelectedContextItem[];
	setSelectedContexts: Dispatch<SetStateAction<SelectedContextItem[]>>;
}
