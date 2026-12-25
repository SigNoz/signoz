import {
	autocompletion,
	type Completion,
	type CompletionContext,
	type CompletionResult,
	type CompletionSource,
	snippet,
	startCompletion,
} from '@codemirror/autocomplete';
import { json } from '@codemirror/lang-json';
import { indentUnit } from '@codemirror/language';
import { type Diagnostic, linter, lintGutter } from '@codemirror/lint';
import type { Extension, Text } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { format } from 'jsonc-parser';

import { type JsonProblem, parseJsonDocument } from '../json/jsonDocument';
import { type JsonSchema, validateSchema } from '../json/jsonSchema';
import {
	type JsonSuggestion,
	suggestFromSchema,
} from '../json/jsonSchemaCompletions';
import type { CodeEditorError, CodeEditorSnippet } from '../types';

interface JsonExtensionsOptions {
	readOnly: boolean;
	formatOnPaste: boolean;
	schema?: JsonSchema;
	snippets?: CodeEditorSnippet[];
	canInsertSnippet: (textBeforeCursor: string) => boolean;
	onErrors: (errors: CodeEditorError[]) => void;
}

const LINT_DELAY_MS = 500;

function findProblems(text: string, schema?: JsonSchema): JsonProblem[] {
	if (!schema) {
		// The native parser is many times faster, and dashboards run to megabytes.
		try {
			JSON.parse(text);
			return [];
		} catch {
			return parseJsonDocument(text).problems;
		}
	}
	const { root, problems } = parseJsonDocument(text);
	return root ? [...validateSchema(root, schema), ...problems] : problems;
}

function toDiagnostic(problem: JsonProblem, doc: Text): Diagnostic {
	return {
		...problem,
		from: Math.min(problem.from, doc.length),
		to: Math.min(problem.to, doc.length),
	};
}

function formatJson(view: EditorView, from = 0, to?: number): boolean {
	const text = view.state.doc.toString();
	const end = to ?? text.length;
	const edits = format(
		text,
		{ offset: from, length: end - from },
		{ tabSize: 2, insertSpaces: true, eol: '\n' },
	);
	view.dispatch({
		changes: edits.map(({ offset, length, content }) => ({
			from: offset,
			to: offset + length,
			insert: content,
		})),
		userEvent: 'input.format',
	});
	return true;
}

const formatPastedJson = EditorView.updateListener.of((update) => {
	const paste = update.transactions.find((tr) => tr.isUserEvent('input.paste'));
	if (!paste) {
		return;
	}
	let from = update.state.doc.length;
	let to = 0;
	update.changes.iterChangedRanges((_fromA, _toA, fromB, toB) => {
		from = Math.min(from, fromB);
		to = Math.max(to, toB);
	});
	queueMicrotask(() => formatJson(update.view, from, to));
});

function snippetSource(
	snippets: CodeEditorSnippet[],
	canInsertSnippet: (textBeforeCursor: string) => boolean,
): CompletionSource {
	const options = snippets.map(
		({ label, insertText, documentation }, index): Completion => ({
			label,
			type: 'text',
			info: documentation,
			boost: -index / snippets.length,
			apply: snippet(insertText),
		}),
	);
	return ({ state, pos, explicit }): CompletionResult | null => {
		const before = state.sliceDoc(0, pos);
		if ((!explicit && !/["{[]$/.test(before)) || !canInsertSnippet(before)) {
			return null;
		}
		return { from: pos, options, validFor: /^[\w:-]*$/ };
	};
}

function toCompletion(suggestion: JsonSuggestion): Completion {
	const insert = snippet(suggestion.template);
	return {
		label: suggestion.label,
		displayLabel: suggestion.displayLabel,
		type: suggestion.kind === 'property' ? 'property' : 'enum',
		apply: (view, completion, from, to): void => {
			insert(view, completion, from, to);
			if (suggestion.suggestsValue) {
				startCompletion(view);
			}
		},
	};
}

function schemaSource(schema: JsonSchema): CompletionSource {
	return ({
		state,
		pos,
		explicit,
	}: CompletionContext): CompletionResult | null => {
		if (!explicit && !/[ :"\w]/.test(state.sliceDoc(pos - 1, pos))) {
			return null;
		}
		const suggestions = suggestFromSchema(state.doc.toString(), pos, schema);
		if (!suggestions || suggestions.options.length === 0) {
			return null;
		}
		return {
			from: suggestions.from,
			to: suggestions.to,
			options: suggestions.options.map(toCompletion),
			validFor: /^"?[\w-]*$/,
		};
	};
}

export function jsonExtensions({
	readOnly,
	formatOnPaste,
	schema,
	snippets,
	canInsertSnippet,
	onErrors,
}: JsonExtensionsOptions): Extension[] {
	const language = [json(), indentUnit.of('  ')];
	if (readOnly) {
		return language;
	}

	const sources: CompletionSource[] = [];
	if (snippets) {
		sources.push(snippetSource(snippets, canInsertSnippet));
	}
	if (schema) {
		sources.push(schemaSource(schema));
	}

	return [
		...language,
		linter(
			({ state: { doc } }) => {
				const problems = findProblems(doc.toString(), schema);
				onErrors(
					problems
						.filter(({ severity }) => severity === 'error')
						.map(({ from, message }) => ({
							line: doc.lineAt(Math.min(from, doc.length)).number,
							message,
						})),
				);
				return problems.map((problem) => toDiagnostic(problem, doc));
			},
			{ delay: LINT_DELAY_MS },
		),
		lintGutter(),
		autocompletion({ override: sources }),
		formatOnPaste ? formatPastedJson : [],
		keymap.of([{ key: 'Shift-Alt-f', run: (view) => formatJson(view) }]),
	];
}
