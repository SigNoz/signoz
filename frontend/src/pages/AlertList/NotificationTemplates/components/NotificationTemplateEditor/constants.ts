import {
	type TemplateVariable,
	TemplateVariableGroup,
} from 'api/notificationTemplates/types';
import {
	MARKDOWN_COMMAND_BY_ID,
	type MarkdownCommandId,
} from 'components/MarkdownEditor/markdownCommands';
import type {
	EditorCommand,
	EditorVariable,
} from 'components/MarkdownEditor/types';

import type { TemplateSnippet } from './types';

const COMMAND_GROUPS: Record<string, MarkdownCommandId[]> = {
	text: ['heading', 'bold', 'italic', 'strikethrough'],
	inline: ['link', 'quote', 'code'],
	block: ['bulleted-list', 'image', 'table'],
};

export const NOTIFICATION_TEMPLATE_COMMANDS: EditorCommand[] = Object.entries(
	COMMAND_GROUPS,
).flatMap(([group, ids]) =>
	ids.map((id) => ({ ...MARKDOWN_COMMAND_BY_ID[id], group })),
);

export const CONDITION_PLACEHOLDER = '$alert.is_firing';

export const HELPER_BLOCKS: TemplateSnippet[] = [
	{
		id: 'if',
		label: 'If',
		text: `{{ if ${CONDITION_PLACEHOLDER} }}\n\n{{ end }}`,
		select: CONDITION_PLACEHOLDER,
	},
	{
		id: 'if-else',
		label: 'If / else',
		text: `{{ if ${CONDITION_PLACEHOLDER} }}\n\n{{ else }}\n\n{{ end }}`,
		select: CONDITION_PLACEHOLDER,
	},
	{
		id: 'if-else-if',
		label: 'If / else if / else',
		text: `{{ if ${CONDITION_PLACEHOLDER} }}\n\n{{ else if $alert.is_recovering }}\n\n{{ else }}\n\n{{ end }}`,
		select: CONDITION_PLACEHOLDER,
	},
	{
		id: 'range-labels',
		label: 'Loop over labels',
		text:
			'{{ range $key, $value := $labels }}\n- **{{ $key }}**: {{ $value }}\n{{ end }}',
	},
];

export const LABEL_VARIABLE_BADGE = 'LABEL';

const BADGE_BY_GROUP: Record<TemplateVariableGroup, string> = {
	[TemplateVariableGroup.labels]: LABEL_VARIABLE_BADGE,
	[TemplateVariableGroup.alert]: 'ALERT',
	[TemplateVariableGroup.rule]: 'RULE',
	[TemplateVariableGroup.log]: 'LINK',
	[TemplateVariableGroup.trace]: 'LINK',
	[TemplateVariableGroup.exception]: 'LINK',
	[TemplateVariableGroup.annotations]: 'ANNOTATION',
	[TemplateVariableGroup.notification]: 'NOTIFICATION',
};

/** The Insert variable menu's entries for the variables API's variables. */
export const toMenuVariables = (
	variables: TemplateVariable[],
): EditorVariable[] =>
	variables.map(({ name, group }) => ({
		name,
		badge: BADGE_BY_GROUP[group],
	}));
