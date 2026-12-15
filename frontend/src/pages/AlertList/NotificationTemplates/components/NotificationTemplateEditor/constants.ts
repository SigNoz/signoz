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

// Mirrors the mapstructure paths of `alertmanagertypes.AlertData`.
export const ALERT_TEMPLATE_VARIABLES: EditorVariable[] = [
	{ name: 'alert.value', badge: 'ALERT' },
	{ name: 'alert.status', badge: 'ALERT' },
	{ name: 'alert.starts_at', badge: 'ALERT' },
	{ name: 'alert.ends_at', badge: 'ALERT' },
	{ name: 'alert.is_firing', badge: 'ALERT' },
	{ name: 'alert.is_resolved', badge: 'ALERT' },
	{ name: 'alert.is_recovering', badge: 'ALERT' },
	{ name: 'alert.is_missing_data', badge: 'ALERT' },
	{ name: 'alert.is_test', badge: 'ALERT' },
	{ name: 'rule.name', badge: 'RULE' },
	{ name: 'rule.severity', badge: 'RULE' },
	{ name: 'rule.url', badge: 'RULE' },
	{ name: 'rule.threshold.value', badge: 'RULE' },
	{ name: 'rule.threshold.op', badge: 'RULE' },
	{ name: 'rule.threshold.recovery_value', badge: 'RULE' },
	{ name: 'log.url', badge: 'LINK' },
	{ name: 'trace.url', badge: 'LINK' },
	{ name: 'exception.url', badge: 'LINK' },
];
