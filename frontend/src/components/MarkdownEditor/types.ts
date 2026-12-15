/** The value every editor command reads and returns. */
export interface EditorSnapshot {
	text: string;
	selectionStart: number;
	selectionEnd: number;
}

export type EditorTransform = (snapshot: EditorSnapshot) => EditorSnapshot;

export interface EditorVariable {
	name: string;
	/** Short tag for the variable's kind, e.g. "QUERY". */
	badge?: string;
}

export interface EditorCommand {
	id: string;
	/** Accessible name and tooltip for the toolbar button. */
	label: string;
	/** The toolbar draws a divider where consecutive commands' groups differ. */
	group?: string;
	run: EditorTransform;
}

/** 1-based, as the status bar reports it. */
export interface CursorPosition {
	line: number;
	column: number;
}

/** `floating` drops the gutter, status bar and format chip and pins the toolbar bottom-right. */
export type EditorToolbarLayout = 'docked' | 'floating';

/** Lets a caller outside the toolbar edit the document, e.g. a snippet menu. */
export interface MarkdownEditorHandle {
	run: (transform: EditorTransform) => void;
}
