import { HighlightStyle } from '@codemirror/language';
import { EditorView } from '@codemirror/view';
import { tags } from '@lezer/highlight';

// `--code-editor-*` comes from CodeEditor.module.scss, which sets it per theme.
export const codeEditorHighlight = HighlightStyle.define([
	{ tag: tags.propertyName, color: 'var(--code-editor-key)' },
	{ tag: tags.string, color: 'var(--code-editor-string)' },
	{ tag: tags.number, color: 'var(--code-editor-number)' },
	{
		tag: [tags.keyword, tags.bool, tags.null, tags.typeName],
		color: 'var(--code-editor-keyword)',
	},
	{ tag: tags.comment, color: 'var(--code-editor-comment)' },
]);

export const codeEditorTheme = EditorView.theme({
	'&': {
		height: '100%',
		fontSize: 'var(--code-editor-font-size)',
		color: 'var(--l1-foreground)',
		backgroundColor: 'transparent',
	},
	'&.cm-focused': { outline: 'none' },
	'.cm-scroller': {
		fontFamily: 'var(--code-editor-font-family)',
		lineHeight: 'var(--code-editor-line-height)',
	},
	'.cm-content': { padding: '0', caretColor: 'var(--l1-foreground)' },
	'.cm-line': { padding: '0 8px 0 4px' },
	'.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--l1-foreground)' },
	'& > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground':
		{ backgroundColor: 'var(--code-editor-selection)' },
	'.cm-activeLine': {
		backgroundColor: 'transparent',
		boxShadow: 'inset 0 0 0 1px var(--code-editor-active-line)',
	},
	'.cm-selectionMatch, &.cm-focused .cm-matchingBracket': {
		backgroundColor: 'var(--code-editor-match)',
	},
	'.cm-searchMatch': { backgroundColor: 'var(--code-editor-search-match)' },
	'.cm-searchMatch-selected': {
		outline: '1px solid var(--code-editor-search-match-border)',
	},

	'.cm-gutters': {
		color: 'var(--l3-foreground)',
		backgroundColor: 'var(--code-editor-background, var(--l1-background))',
		border: 'none',
	},
	'.cm-lineNumbers .cm-gutterElement': {
		minWidth: '36px',
		padding: '0 4px 0 8px',
	},
	'.cm-activeLineGutter': {
		color: 'var(--l1-foreground)',
		backgroundColor: 'transparent',
	},
	'.cm-gutter-lint': { width: '16px' },
	'.cm-gutter-lint .cm-gutterElement': { padding: '2px' },
	'.cm-foldGutter .cm-gutterElement': { width: '18px', cursor: 'pointer' },
	'.cm-foldGutter span::before': {
		content: "''",
		display: 'inline-block',
		width: '5px',
		height: '5px',
		margin: '0 0 1px 6px',
		borderRight: '1px solid currentColor',
		borderBottom: '1px solid currentColor',
	},
	'.cm-fold-open::before': { transform: 'translateY(-2px) rotate(45deg)' },
	'.cm-fold-closed::before': { transform: 'rotate(-45deg)' },
	'.cm-fold-open': { opacity: '0', transition: 'opacity 0.2s' },
	'.cm-gutters:hover .cm-fold-open': { opacity: '1' },
	'.cm-foldPlaceholder': {
		margin: '0 4px',
		color: 'var(--l3-foreground)',
		backgroundColor: 'transparent',
		border: 'none',
	},

	'.cm-panels': {
		color: 'var(--l1-foreground)',
		backgroundColor: 'var(--l2-background)',
	},
	'.cm-panels.cm-panels-top': { borderBottom: '1px solid var(--l2-border)' },
	'.cm-panel.cm-search': {
		fontFamily: 'Inter, sans-serif',
		padding: '6px 28px 6px 8px',
	},
	'.cm-textfield': {
		padding: '2px 6px',
		color: 'var(--l1-foreground)',
		backgroundColor: 'var(--l1-background)',
		border: '1px solid var(--l2-border)',
		borderRadius: '2px',
	},
	'.cm-button': {
		color: 'var(--l1-foreground)',
		background: 'var(--l1-background)',
		border: '1px solid var(--l2-border)',
		borderRadius: '2px',
	},
	'.cm-panel.cm-search [name=close]': { color: 'var(--l1-foreground)' },

	'.cm-tooltip': {
		color: 'var(--l1-foreground)',
		backgroundColor: 'var(--l2-background)',
		border: '1px solid var(--l2-border)',
		borderRadius: '4px',
	},
	'.cm-tooltip-lint': { maxWidth: '480px' },
	'.cm-tooltip.cm-tooltip-autocomplete > ul': {
		fontFamily: 'var(--code-editor-font-family)',
		maxHeight: '240px',
	},
	'.cm-tooltip.cm-tooltip-autocomplete > ul > li': { padding: '2px 8px' },
	'.cm-tooltip-autocomplete ul li[aria-selected]': {
		color: 'var(--l1-foreground)',
		background: 'var(--code-editor-selection)',
	},
	'.cm-tooltip.cm-completionInfo': { padding: '6px 8px', maxWidth: '320px' },
});
