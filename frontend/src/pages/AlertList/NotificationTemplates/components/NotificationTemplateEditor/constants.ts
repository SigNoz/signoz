import { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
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

const ALERT = 'ALERT';
const RULE = 'RULE';
const LINK = 'LINK';
const ANNOTATION = 'ANNOTATION';

// The contract's bodyVariables (`POST /api/v2/rules/editor/template_variables`)
// that don't depend on a rule's labels.
const BODY_VARIABLES: EditorVariable[] = [
	{ name: 'value', badge: ALERT },
	{ name: 'threshold', badge: RULE },
	{ name: 'alert.status', badge: ALERT },
	{ name: 'alert.receiver', badge: ALERT },
	{ name: 'alert.value', badge: ALERT },
	{ name: 'alert.starts_at', badge: ALERT },
	{ name: 'alert.ends_at', badge: ALERT },
	{ name: 'alert.fingerprint', badge: ALERT },
	{ name: 'alert.is_firing', badge: ALERT },
	{ name: 'alert.is_resolved', badge: ALERT },
	{ name: 'alert.is_recovering', badge: ALERT },
	{ name: 'alert.is_missing_data', badge: ALERT },
	{ name: 'alert.is_test', badge: ALERT },
	{ name: 'rule.name', badge: RULE },
	{ name: 'rule.id', badge: RULE },
	{ name: 'rule.url', badge: RULE },
	{ name: 'rule.severity', badge: RULE },
	{ name: 'rule.match_type', badge: RULE },
	{ name: 'rule.threshold.value', badge: RULE },
	{ name: 'rule.threshold.op', badge: RULE },
	{ name: 'rule.threshold.recovery_value', badge: RULE },
	{ name: 'labels', badge: LABEL_VARIABLE_BADGE },
	{ name: 'annotations', badge: ANNOTATION },
	{ name: 'annotations.summary', badge: ANNOTATION },
	{ name: 'annotations.description', badge: ANNOTATION },
];

// Metrics alerts link to no other signal.
const LINK_BY_ALERT_TYPE: Partial<Record<RuletypesAlertTypeDTO, string>> = {
	[RuletypesAlertTypeDTO.LOGS_BASED_ALERT]: 'log.url',
	[RuletypesAlertTypeDTO.TRACES_BASED_ALERT]: 'trace.url',
	[RuletypesAlertTypeDTO.AI_TRACES_BASED_ALERT]: 'trace.url',
	[RuletypesAlertTypeDTO.EXCEPTIONS_BASED_ALERT]: 'exception.url',
};

export const bodyVariablesFor = (
	alertType: RuletypesAlertTypeDTO,
): EditorVariable[] => {
	const link = LINK_BY_ALERT_TYPE[alertType];
	return link
		? [...BODY_VARIABLES, { name: link, badge: LINK }]
		: BODY_VARIABLES;
};
