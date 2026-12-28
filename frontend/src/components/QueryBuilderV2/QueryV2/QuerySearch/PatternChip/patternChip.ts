import { EditorState, StateEffect, StateField } from '@codemirror/state';
import {
	Decoration,
	type DecorationSet,
	EditorView,
	WidgetType,
} from '@codemirror/view';

import styles from './PatternChip.module.scss';

const MIN_CHIP_LENGTH = 48;

const QUOTED = `"(?:[^"\\\\]|\\\\[^])*"|'(?:[^'\\\\]|\\\\[^])*'`;

// The quoted alternative comes first so a pattern( inside another value is skipped.
const PATTERN_CALL_OR_QUOTED = new RegExp(
	`${QUOTED}|\\bpattern[ \\t]*\\(((?:${QUOTED}|[^"')])*)\\)`,
	'gi',
);

class PatternChipWidget extends WidgetType {
	constructor(private readonly templates: string) {
		super();
	}

	eq(other: PatternChipWidget): boolean {
		return other.templates === this.templates;
	}

	toDOM(view: EditorView): HTMLElement {
		const chip = document.createElement('span');
		chip.className = styles.patternChip;
		chip.title = this.templates;
		chip.dataset.testid = 'query-search-pattern-chip';

		const template = document.createElement('span');
		template.className = styles.template;
		template.textContent = this.templates;
		chip.append('pattern(', template, ')');

		chip.addEventListener('mousedown', (event) => {
			event.preventDefault();
			view.dispatch({ selection: { anchor: view.posAtDOM(chip) + 1 } });
			view.focus();
		});
		return chip;
	}
}

const setFocused = StateEffect.define<boolean>();

interface PatternChips {
	isFocused: boolean;
	decorations: DecorationSet;
}

function buildPatternChips(
	state: EditorState,
	isFocused: boolean,
): PatternChips {
	const { from: selectionFrom, to: selectionTo } = state.selection.main;
	const chips = [...state.doc.toString().matchAll(PATTERN_CALL_OR_QUOTED)]
		.filter(([call, templates]) => templates && call.length >= MIN_CHIP_LENGTH)
		.map(({ 0: call, 1: templates, index = 0 }) =>
			Decoration.replace({ widget: new PatternChipWidget(templates) }).range(
				index,
				index + call.length,
			),
		)
		.filter(
			({ from, to }) => !isFocused || selectionTo <= from || selectionFrom >= to,
		);
	return { isFocused, decorations: Decoration.set(chips) };
}

// A state field, because a template can span lines and a view plugin cannot replace line breaks.
const patternChips = StateField.define<PatternChips>({
	create: (state) => buildPatternChips(state, false),
	update: (value, transaction) => {
		const focusEffect = transaction.effects.find((effect) =>
			effect.is(setFocused),
		);
		if (!focusEffect && !transaction.docChanged && !transaction.selection) {
			return value;
		}
		return buildPatternChips(
			transaction.state,
			focusEffect ? focusEffect.value : value.isFocused,
		);
	},
	provide: (field) =>
		EditorView.decorations.from(field, ({ decorations }) => decorations),
});

/** Draws a long pattern() as a one-line chip until the cursor is inside it. */
export const patternChipExtension = [
	patternChips,
	EditorView.focusChangeEffect.of((_, focusing) => setFocused.of(focusing)),
];
