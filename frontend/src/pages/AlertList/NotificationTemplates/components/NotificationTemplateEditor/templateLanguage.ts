import {
	autocompletion,
	type Completion,
	type CompletionContext,
	type CompletionResult,
} from '@codemirror/autocomplete';
import {
	type Extension,
	Facet,
	type Range,
	type Text,
} from '@codemirror/state';
import {
	Decoration,
	type DecorationSet,
	EditorView,
	ViewPlugin,
	type ViewUpdate,
} from '@codemirror/view';
import type {
	PreviewIssue,
	TemplateFunction,
	TemplateVariable,
} from 'api/notificationTemplates/types';

export interface TemplateLanguageData {
	variables: TemplateVariable[];
	functions: TemplateFunction[];
	errors: PreviewIssue[];
	warnings: PreviewIssue[];
}

const EMPTY: TemplateLanguageData = {
	variables: [],
	functions: [],
	errors: [],
	warnings: [],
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

const escapeRegExp = (text: string): string =>
	text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Every place `variable` appears as a whole variable, not as a prefix. */
function occurrencesOf(doc: Text, variable: string): number[] {
	const pattern = new RegExp(`${escapeRegExp(variable)}(?![\\w.])`, 'g');
	const text = doc.toString();
	return [...text.matchAll(pattern)].map((match) => match.index ?? 0);
}

const issueMarks = (
	doc: Text,
	issues: PreviewIssue[],
	severity: 'error' | 'warning',
): Range<Decoration>[] =>
	issues
		.filter(({ field, variable }) => field === 'body' && variable)
		.flatMap(({ variable = '', message }) =>
			occurrencesOf(doc, variable).map((from) =>
				Decoration.mark({
					class: `cm-template-${severity}`,
					attributes: { title: message },
				}).range(from, from + variable.length),
			),
		);

// The API reports issues without a position, so a variable it names is
// underlined wherever it appears. Issues that name none are only listed in
// Preview and the Save tooltip.
function buildIssueMarks(view: EditorView): DecorationSet {
	const { errors, warnings } = view.state.facet(templateData);
	const { doc } = view.state;
	return Decoration.set(
		[
			...issueMarks(doc, errors, 'error'),
			...issueMarks(doc, warnings, 'warning'),
		],
		true,
	);
}

const issuesPlugin = ViewPlugin.fromClass(
	class {
		decorations: DecorationSet;

		constructor(view: EditorView) {
			this.decorations = buildIssueMarks(view);
		}

		update(update: ViewUpdate): void {
			if (
				update.docChanged ||
				update.startState.facet(templateData) !== update.state.facet(templateData)
			) {
				this.decorations = buildIssueMarks(update.view);
			}
		}
	},
	{ decorations: (plugin): DecorationSet => plugin.decorations },
);

const issuesTheme = EditorView.theme({
	'.cm-template-error': {
		textDecoration: 'underline wavy var(--bg-cherry-400)',
		textUnderlineOffset: '3px',
	},
	'.cm-template-warning': {
		textDecoration: 'underline wavy var(--bg-amber-400)',
		textUnderlineOffset: '3px',
	},
});

/** Static: the completion source and issue marks read their data from the facet. */
export const TEMPLATE_LANGUAGE: Extension = [
	autocompletion({ override: [completeTemplate], activateOnTyping: true }),
	issuesPlugin,
	issuesTheme,
];

export const templateLanguageData = (data: TemplateLanguageData): Extension =>
	templateData.of(data);
