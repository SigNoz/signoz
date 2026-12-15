import {
	autocompletion,
	type Completion,
	type CompletionContext,
	type CompletionResult,
} from '@codemirror/autocomplete';
import type { Extension } from '@codemirror/state';

import { ALERT_TEMPLATE_VARIABLES } from './constants';

const VARIABLE_BEFORE = /\$[\w.]*$/;
const ACTION_OPEN_BEFORE = /\{\{-?\s*$/;

const VARIABLE_OPTIONS: Completion[] = ALERT_TEMPLATE_VARIABLES.map(
	({ name, badge }) => ({ label: `$${name}`, type: 'variable', detail: badge }),
);

function completeVariable(context: CompletionContext): CompletionResult | null {
	const variable = context.matchBefore(VARIABLE_BEFORE);
	if (variable) {
		return {
			from: variable.from,
			options: VARIABLE_OPTIONS,
			validFor: /^\$[\w.]*$/,
		};
	}

	if (context.matchBefore(ACTION_OPEN_BEFORE)) {
		return { from: context.pos, options: VARIABLE_OPTIONS };
	}

	return null;
}

/** Completes the fixed alert variables after `$` and inside `{{ }}`. */
export const TEMPLATE_LANGUAGE: Extension = autocompletion({
	override: [completeVariable],
	activateOnTyping: true,
});
