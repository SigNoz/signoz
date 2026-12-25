import type { ReactNode } from 'react';

import type { JsonSchema } from './json/jsonSchema';

export type CodeEditorLanguage = 'json' | 'sql' | 'text';

export interface CodeEditorSnippet {
	label: string;
	insertText: string;
	documentation?: string;
}

export interface CodeEditorError {
	/** 1-based. */
	line: number;
	message: string;
}

export interface CodeEditorProps {
	value: string;
	onChange?: (value: string) => void;
	language?: CodeEditorLanguage;
	readOnly?: boolean;
	height?: string;
	fontSize?: number;
	lineHeight?: number;
	fontFamily?: string;
	wrapLines?: boolean;
	lineNumbers?: boolean;
	folding?: boolean;
	formatOnPaste?: boolean;
	/** Validates a `json` document and completes its property names and values. */
	jsonSchema?: JsonSchema;
	/** Offered by autocomplete where `canInsertSnippet` allows, in this order. Keep the identity stable. */
	snippets?: CodeEditorSnippet[];
	canInsertSnippet?: (textBeforeCursor: string) => boolean;
	/** Reports the syntax and schema errors after each check. Needs `jsonSchema`. */
	onErrorsChange?: (errors: CodeEditorError[]) => void;
	/** Shown while the editor chunk loads. */
	loading?: ReactNode;
	ariaLabel?: string;
	testId?: string;
}
