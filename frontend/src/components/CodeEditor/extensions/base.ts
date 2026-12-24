import {
	autocompletion,
	closeBrackets,
	closeBracketsKeymap,
	completionKeymap,
} from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import {
	bracketMatching,
	codeFolding,
	foldGutter,
	foldKeymap,
	indentOnInput,
	syntaxHighlighting,
} from '@codemirror/language';
import { lintKeymap } from '@codemirror/lint';
import {
	highlightSelectionMatches,
	search,
	searchKeymap,
} from '@codemirror/search';
import { EditorState, type Extension } from '@codemirror/state';
import {
	crosshairCursor,
	drawSelection,
	dropCursor,
	EditorView,
	highlightActiveLine,
	highlightActiveLineGutter,
	highlightSpecialChars,
	keymap,
	lineNumbers as lineNumberGutter,
	rectangularSelection,
} from '@codemirror/view';

import { codeEditorHighlight, codeEditorTheme } from './theme';

interface BaseExtensionsOptions {
	readOnly: boolean;
	wrapLines: boolean;
	lineNumbers: boolean;
	folding: boolean;
	ariaLabel: string;
}

// Mod-Enter is the submit shortcut of the forms around the editor.
const EDITOR_KEYMAP = defaultKeymap.filter(({ key }) => key !== 'Mod-Enter');

function foldMarker(open: boolean): HTMLElement {
	const marker = document.createElement('span');
	marker.className = open ? 'cm-fold-open' : 'cm-fold-closed';
	marker.title = open ? 'Fold' : 'Unfold';
	return marker;
}

export function baseExtensions({
	readOnly,
	wrapLines,
	lineNumbers,
	folding,
	ariaLabel,
}: BaseExtensionsOptions): Extension[] {
	return [
		codeEditorTheme,
		syntaxHighlighting(codeEditorHighlight),
		EditorView.contentAttributes.of({ 'aria-label': ariaLabel }),
		lineNumbers ? lineNumberGutter() : [],
		highlightSpecialChars(),
		drawSelection(),
		EditorState.allowMultipleSelections.of(true),
		EditorView.clickAddsSelectionRange.of((event) => event.altKey),
		rectangularSelection({
			eventFilter: (event) => event.altKey && event.shiftKey,
		}),
		crosshairCursor({ key: 'Alt' }),
		bracketMatching(),
		highlightSelectionMatches(),
		search({ top: true }),
		wrapLines ? EditorView.lineWrapping : [],
		folding ? [codeFolding(), foldGutter({ markerDOM: foldMarker })] : [],
		readOnly
			? []
			: [
					history(),
					dropCursor(),
					highlightActiveLine(),
					highlightActiveLineGutter(),
					indentOnInput(),
					closeBrackets(),
					autocompletion(),
				],
		keymap.of([
			...closeBracketsKeymap,
			...EDITOR_KEYMAP,
			...searchKeymap,
			...historyKeymap,
			...foldKeymap,
			...completionKeymap,
			...lintKeymap,
		]),
	];
}
