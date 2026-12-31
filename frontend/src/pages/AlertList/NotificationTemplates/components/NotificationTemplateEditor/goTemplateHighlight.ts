import type { Extension, Range } from '@codemirror/state';
import {
	Decoration,
	type DecorationSet,
	EditorView,
	ViewPlugin,
	type ViewUpdate,
} from '@codemirror/view';

const ACTION_PATTERN = /\{\{-?[^}]*-?\}\}/g;
const KEYWORD_PATTERN =
	/(^|[^\w$.])(if|else|end|range|with|define|template|block|break|continue)(?![\w.])/g;

const ACTION_MARK = Decoration.mark({ class: 'cm-template-action' });
const KEYWORD_MARK = Decoration.mark({ class: 'cm-template-keyword' });

function pushKeywordMarks(
	action: string,
	actionFrom: number,
	ranges: Range<Decoration>[],
): void {
	KEYWORD_PATTERN.lastIndex = 0;
	let match = KEYWORD_PATTERN.exec(action);
	while (match !== null) {
		const from = actionFrom + match.index + match[1].length;
		ranges.push(KEYWORD_MARK.range(from, from + match[2].length));
		match = KEYWORD_PATTERN.exec(action);
	}
}

// Actions spanning lines are left uncoloured: per-line scanning keeps this a
// cheap pass, and the engine's validation is what reports real syntax errors.
function buildDecorations(view: EditorView): DecorationSet {
	const { doc } = view.state;
	const ranges: Range<Decoration>[] = [];

	for (let lineNumber = 1; lineNumber <= doc.lines; lineNumber += 1) {
		const line = doc.line(lineNumber);
		ACTION_PATTERN.lastIndex = 0;
		let match = ACTION_PATTERN.exec(line.text);
		while (match !== null) {
			const from = line.from + match.index;
			ranges.push(ACTION_MARK.range(from, from + match[0].length));
			pushKeywordMarks(match[0], from, ranges);
			match = ACTION_PATTERN.exec(line.text);
		}
	}

	return Decoration.set(ranges, true);
}

const syntaxTheme = EditorView.theme({
	'.cm-template-action': { color: 'var(--template-syntax-action)' },
	'.cm-template-keyword': {
		color: 'var(--template-syntax-keyword)',
		fontWeight: '600',
	},
});

const highlightPlugin = ViewPlugin.fromClass(
	class {
		decorations: DecorationSet;

		constructor(view: EditorView) {
			this.decorations = buildDecorations(view);
		}

		update(update: ViewUpdate): void {
			if (update.docChanged || update.viewportChanged) {
				this.decorations = buildDecorations(update.view);
			}
		}
	},
	{ decorations: (plugin): DecorationSet => plugin.decorations },
);

/** Colours Go template actions over the Markdown highlighting. */
export function goTemplateHighlight(): Extension {
	return [highlightPlugin, syntaxTheme];
}
