import type { TemplateVariable } from 'api/notificationTemplates/types';
import {
	IMAGE_COMMAND,
	MARKDOWN_COMMANDS,
	QUOTE_COMMAND,
	STRIKETHROUGH_COMMAND,
} from 'components/MarkdownEditor/markdownCommands';
import type {
	EditorCommand,
	EditorVariable,
} from 'components/MarkdownEditor/types';

import type { TemplateSnippet } from './types';

const COMMAND_BY_ID = new Map(
	[
		...MARKDOWN_COMMANDS,
		STRIKETHROUGH_COMMAND,
		QUOTE_COMMAND,
		IMAGE_COMMAND,
	].map((command) => [command.id, command]),
);

const COMMAND_GROUPS: Record<string, string[]> = {
	text: ['heading', 'bold', 'italic', 'strikethrough'],
	inline: ['link', 'quote', 'code'],
	block: ['bulleted-list', 'image', 'table'],
};

export const NOTIFICATION_TEMPLATE_COMMANDS: EditorCommand[] = Object.entries(
	COMMAND_GROUPS,
).flatMap(([group, ids]) =>
	ids.flatMap((id) => {
		const command = COMMAND_BY_ID.get(id);
		return command ? [{ ...command, group }] : [];
	}),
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

const BADGE_BY_GROUP: Record<string, string> = {
	labels: LABEL_VARIABLE_BADGE,
	alert: 'ALERT',
	rule: 'RULE',
	log: 'LINK',
	trace: 'LINK',
	exception: 'LINK',
	annotations: 'ANNOTATION',
};

/** The Insert variable menu's entries for the variables API's variables. */
export const toMenuVariables = (
	variables: TemplateVariable[],
): EditorVariable[] =>
	variables.map(({ name, group }) => ({
		name,
		badge: BADGE_BY_GROUP[group] ?? group.toUpperCase(),
	}));
