import { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';

import type { TemplateVariable, TemplateVariables } from '../types';

const v = (
	name: string,
	type: string,
	group: string,
	description = '',
): TemplateVariable => ({ name, type, group, description });

const RULE_VARIABLES: TemplateVariable[] = [
	v('rule.name', 'string', 'rule', 'Name of the alert rule'),
	v('rule.id', 'string', 'rule', 'ID of the alert rule'),
	v('rule.url', 'string', 'rule', 'Link to the alert in SigNoz'),
	v('rule.severity', 'string', 'rule', 'Severity of the threshold that fired'),
	v(
		'rule.match_type',
		'string',
		'rule',
		'How the threshold is matched over the evaluation window',
	),
	v(
		'rule.threshold.value',
		'string',
		'rule',
		'Threshold that was crossed, with unit',
	),
	v(
		'rule.threshold.op',
		'string',
		'rule',
		'Comparison against the threshold: above, below, equal, not equal',
	),
	v(
		'rule.threshold.recovery_value',
		'string',
		'rule',
		'Value the alert must cross back past to resolve',
	),
];

const TITLE_ONLY_VARIABLES: TemplateVariable[] = [
	v(
		'alert.status',
		'string',
		'alert',
		'Overall status of the notification: firing if any alert in it is firing, else resolved',
	),
	v(
		'alert.receiver',
		'string',
		'alert',
		'Name of the channel receiving the notification',
	),
	v(
		'alert.total_firing',
		'int',
		'alert',
		'Number of firing alerts in this notification',
	),
	v(
		'alert.total_resolved',
		'int',
		'alert',
		'Number of resolved alerts in this notification',
	),
];

const BODY_ALERT_VARIABLES: TemplateVariable[] = [
	v(
		'alert.status',
		'string',
		'alert',
		'Status of this alert: firing or resolved',
	),
	v(
		'alert.receiver',
		'string',
		'alert',
		'Name of the channel receiving the notification',
	),
	v(
		'alert.value',
		'string',
		'alert',
		'Value that crossed the threshold, with unit',
	),
	v('alert.starts_at', 'time', 'alert', 'When the alert started firing'),
	v(
		'alert.ends_at',
		'time',
		'alert',
		'When the alert resolved; only meaningful once resolved',
	),
	v('alert.fingerprint', 'string', 'alert', 'Unique ID of this alert'),
	v('alert.is_firing', 'bool', 'alert', 'True while the alert is firing'),
	v('alert.is_resolved', 'bool', 'alert', 'True once the alert has resolved'),
	v(
		'alert.is_recovering',
		'bool',
		'alert',
		'True while the value is between the threshold and the recovery threshold',
	),
	v('alert.is_test', 'bool', 'alert', 'True when sent as a test notification'),
	v('alert.is_missing_data', 'bool', 'alert'),
	v('value', 'string', 'alert', 'Shortcut for alert.value'),
];

const LINK_VARIABLES: Partial<Record<string, TemplateVariable>> = {
	[RuletypesAlertTypeDTO.LOGS_BASED_ALERT]: v(
		'log.url',
		'string',
		'log',
		"Logs explorer filtered to this alert's query and time window",
	),
	[RuletypesAlertTypeDTO.TRACES_BASED_ALERT]: v(
		'trace.url',
		'string',
		'trace',
		"Traces explorer filtered to this alert's query and time window",
	),
	[RuletypesAlertTypeDTO.AI_TRACES_BASED_ALERT]: v(
		'trace.url',
		'string',
		'trace',
		"Traces explorer filtered to this alert's query and time window",
	),
	[RuletypesAlertTypeDTO.EXCEPTIONS_BASED_ALERT]: v(
		'exception.url',
		'string',
		'exception',
		'Exceptions filtered to this alert',
	),
};

const annotationVariables = (summaryGroup: string): TemplateVariable[] => [
	v('annotations', 'map', 'annotations', summaryGroup),
	v('annotations.summary', 'string', 'annotations'),
	v('annotations.description', 'string', 'annotations'),
];

export function templateVariablesFixture(
	groupByKeys: string[],
	alertType?: string,
): TemplateVariables {
	const link = alertType ? LINK_VARIABLES[alertType] : undefined;
	const labelKeys = groupByKeys.map((key) =>
		v(`labels.${key}`, 'string', 'labels'),
	);
	return {
		titleVariables: [
			...TITLE_ONLY_VARIABLES,
			...RULE_VARIABLES,
			v(
				'external_url',
				'string',
				'notification',
				'Base URL of this SigNoz instance',
			),
			v(
				'labels',
				'map',
				'labels',
				'Labels of all alerts in the notification; values differing across alerts are joined with commas',
			),
			...labelKeys,
			v(
				'common_labels',
				'map',
				'labels',
				'Labels with the same value on every alert in the notification',
			),
			v('group_labels', 'map', 'labels', 'Labels the notification is grouped by'),
			...annotationVariables('Annotations of all alerts in the notification'),
			v(
				'common_annotations',
				'map',
				'annotations',
				'Annotations with the same value on every alert in the notification',
			),
		],
		bodyVariables: [
			...BODY_ALERT_VARIABLES,
			...RULE_VARIABLES,
			v('threshold', 'string', 'rule', 'Shortcut for rule.threshold.value'),
			...(link ? [link] : []),
			v('labels', 'map', 'labels', 'Labels of this alert'),
			...labelKeys,
			...annotationVariables('Annotations of this alert'),
		],
	};
}
