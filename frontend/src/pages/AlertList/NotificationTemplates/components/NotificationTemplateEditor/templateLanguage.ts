import {
	autocompletion,
	type Completion,
	type CompletionContext,
	type CompletionResult,
} from '@codemirror/autocomplete';
import { type Extension, Facet } from '@codemirror/state';
import type {
	TemplateFunction,
	TemplateVariable,
} from 'api/notificationTemplates/types';

export interface TemplateLanguageData {
	variables: TemplateVariable[];
	functions: TemplateFunction[];
}

const EMPTY: TemplateLanguageData = {
	variables: [],
	functions: [],
};

const templateData = Facet.define<TemplateLanguageData, TemplateLanguageData>({
	combine: (values) => values[0] ?? EMPTY,
});

const PIPE_BEFORE = /\|\s*\w*$/;
const VARIABLE_BEFORE = /\$[\w.]*$/;
const ACTION_OPEN_BEFORE = /\{\{-?\s*$/;

const variableOption = ({
	name,
	type,
	description,
}: TemplateVariable): Completion => ({
	label: `$${name}`,
	type: 'variable',
	detail: type,
	info: description || undefined,
});

const functionOption = ({
	name,
	returns,
	description,
	example,
}: TemplateFunction): Completion => ({
	label: name,
	type: 'function',
	detail: returns,
	info: `${description}. e.g. ${example}`,
});

function completeTemplate(context: CompletionContext): CompletionResult | null {
	const { variables, functions } = context.state.facet(templateData);

	const pipe = context.matchBefore(PIPE_BEFORE);
	if (pipe && functions.length) {
		const word = /\w*$/.exec(pipe.text)?.[0] ?? '';
		return {
			from: context.pos - word.length,
			options: functions.map(functionOption),
			validFor: /^\w*$/,
		};
	}

	const variable = context.matchBefore(VARIABLE_BEFORE);
	if (variable && variables.length) {
		return {
			from: variable.from,
			options: variables.map(variableOption),
			validFor: /^\$[\w.]*$/,
		};
	}

	if (context.matchBefore(ACTION_OPEN_BEFORE) && variables.length) {
		return { from: context.pos, options: variables.map(variableOption) };
	}

	return null;
}

/** Static: the completion source reads its data from the facet. */
export const TEMPLATE_LANGUAGE: Extension = autocompletion({
	override: [completeTemplate],
	activateOnTyping: true,
});

export const templateLanguageData = (data: TemplateLanguageData): Extension =>
	templateData.of(data);
