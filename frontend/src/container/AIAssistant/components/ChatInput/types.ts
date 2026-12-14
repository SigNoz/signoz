import type { ContextCategory } from './contextPicker';

/** A resource picked with `@` for the next message. */
export interface SelectedContextItem {
	category: ContextCategory;
	entityId: string;
	value: string;
}
