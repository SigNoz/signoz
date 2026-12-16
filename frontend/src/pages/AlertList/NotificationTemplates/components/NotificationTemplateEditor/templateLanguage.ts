import {
	autocompletion,
	type Completion,
	type CompletionContext,
	type CompletionResult,
} from '@codemirror/autocomplete';
import type { Extension } from '@codemirror/state';

import type { EditorVariable } from 'components/MarkdownEditor/types';

const VARIABLE_BEFORE = /\$[\w.]*$/;
const ACTION_OPEN_BEFORE = /\{\{-?\s*$/;

/** Completes `variables` after `$` and inside `{{ }}`. */
export function templateLanguage(variables: EditorVariable[]): Extension {
	const options: Completion[] = variables.map(({ name, badge }) => ({
		label: `$${name}`,
		type: 'variable',
		detail: badge,
	}));

	const completeVariable = (
		context: CompletionContext,
	): CompletionResult | null => {
		const variable = context.matchBefore(VARIABLE_BEFORE);
		if (variable) {
			return { from: variable.from, options, validFor: /^\$[\w.]*$/ };
		}
		if (context.matchBefore(ACTION_OPEN_BEFORE)) {
			return { from: context.pos, options };
		}
		return null;
	};

	return autocompletion({
		override: [completeVariable],
		activateOnTyping: true,
	});
}
