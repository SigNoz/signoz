import { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
import {
	type TemplateVariable,
	TemplateVariableGroup,
	type TemplateVariables,
	TemplateVariableType,
} from 'api/notificationTemplates/types';

const buildTemplateVariable = (
	name: string,
	type: TemplateVariableType,
	group: TemplateVariableGroup,
	description = '',
): TemplateVariable => ({ name, type, group, description });

const RULE_VARIABLES: TemplateVariable[] = [
	buildTemplateVariable(
		'rule.name',
		TemplateVariableType.string,
		TemplateVariableGroup.rule,
		'Name of the alert rule',
	),
	buildTemplateVariable(
		'rule.id',
		TemplateVariableType.string,
		TemplateVariableGroup.rule,
		'ID of the alert rule',
	),
	buildTemplateVariable(
		'rule.url',
		TemplateVariableType.string,
		TemplateVariableGroup.rule,
		'Link to the alert in SigNoz',
	),
	buildTemplateVariable(
		'rule.severity',
		TemplateVariableType.string,
		TemplateVariableGroup.rule,
		'Severity of the threshold that fired',
	),
	buildTemplateVariable(
		'rule.match_type',
		TemplateVariableType.string,
		TemplateVariableGroup.rule,
		'How the threshold is matched over the evaluation window',
	),
	buildTemplateVariable(
		'rule.threshold.value',
		TemplateVariableType.string,
		TemplateVariableGroup.rule,
		'Threshold that was crossed, with unit',
	),
	buildTemplateVariable(
		'rule.threshold.op',
		TemplateVariableType.string,
		TemplateVariableGroup.rule,
		'Comparison against the threshold: above, below, equal, not equal',
	),
	buildTemplateVariable(
		'rule.threshold.recovery_value',
		TemplateVariableType.string,
		TemplateVariableGroup.rule,
		'Value the alert must cross back past to resolve',
	),
];

const TITLE_ONLY_VARIABLES: TemplateVariable[] = [
	buildTemplateVariable(
		'alert.status',
		TemplateVariableType.string,
		TemplateVariableGroup.alert,
		'Overall status of the notification: firing if any alert in it is firing, else resolved',
	),
	buildTemplateVariable(
		'alert.receiver',
		TemplateVariableType.string,
		TemplateVariableGroup.alert,
		'Name of the channel receiving the notification',
	),
	buildTemplateVariable(
		'alert.total_firing',
		TemplateVariableType.int,
		TemplateVariableGroup.alert,
		'Number of firing alerts in this notification',
	),
	buildTemplateVariable(
		'alert.total_resolved',
		TemplateVariableType.int,
		TemplateVariableGroup.alert,
		'Number of resolved alerts in this notification',
	),
];

const BODY_ALERT_VARIABLES: TemplateVariable[] = [
	buildTemplateVariable(
		'alert.status',
		TemplateVariableType.string,
		TemplateVariableGroup.alert,
		'Status of this alert: firing or resolved',
	),
	buildTemplateVariable(
		'alert.receiver',
		TemplateVariableType.string,
		TemplateVariableGroup.alert,
		'Name of the channel receiving the notification',
	),
	buildTemplateVariable(
		'alert.value',
		TemplateVariableType.string,
		TemplateVariableGroup.alert,
		'Value that crossed the threshold, with unit',
	),
	buildTemplateVariable(
		'alert.starts_at',
		TemplateVariableType.time,
		TemplateVariableGroup.alert,
		'When the alert started firing',
	),
	buildTemplateVariable(
		'alert.ends_at',
		TemplateVariableType.time,
		TemplateVariableGroup.alert,
		'When the alert resolved; only meaningful once resolved',
	),
	buildTemplateVariable(
		'alert.fingerprint',
		TemplateVariableType.string,
		TemplateVariableGroup.alert,
		'Unique ID of this alert',
	),
	buildTemplateVariable(
		'alert.is_firing',
		TemplateVariableType.bool,
		TemplateVariableGroup.alert,
		'True while the alert is firing',
	),
	buildTemplateVariable(
		'alert.is_resolved',
		TemplateVariableType.bool,
		TemplateVariableGroup.alert,
		'True once the alert has resolved',
	),
	buildTemplateVariable(
		'alert.is_recovering',
		TemplateVariableType.bool,
		TemplateVariableGroup.alert,
		'True while the value is between the threshold and the recovery threshold',
	),
	buildTemplateVariable(
		'alert.is_test',
		TemplateVariableType.bool,
		TemplateVariableGroup.alert,
		'True when sent as a test notification',
	),
	buildTemplateVariable(
		'alert.is_missing_data',
		TemplateVariableType.bool,
		TemplateVariableGroup.alert,
	),
	buildTemplateVariable(
		'value',
		TemplateVariableType.string,
		TemplateVariableGroup.alert,
		'Shortcut for alert.value',
	),
];

const LINK_VARIABLES: Partial<Record<string, TemplateVariable>> = {
	[RuletypesAlertTypeDTO.LOGS_BASED_ALERT]: buildTemplateVariable(
		'log.url',
		TemplateVariableType.string,
		TemplateVariableGroup.log,
		"Logs explorer filtered to this alert's query and time window",
	),
	[RuletypesAlertTypeDTO.TRACES_BASED_ALERT]: buildTemplateVariable(
		'trace.url',
		TemplateVariableType.string,
		TemplateVariableGroup.trace,
		"Traces explorer filtered to this alert's query and time window",
	),
	[RuletypesAlertTypeDTO.AI_TRACES_BASED_ALERT]: buildTemplateVariable(
		'trace.url',
		TemplateVariableType.string,
		TemplateVariableGroup.trace,
		"Traces explorer filtered to this alert's query and time window",
	),
	[RuletypesAlertTypeDTO.EXCEPTIONS_BASED_ALERT]: buildTemplateVariable(
		'exception.url',
		TemplateVariableType.string,
		TemplateVariableGroup.exception,
		'Exceptions filtered to this alert',
	),
};

const annotationVariables = (summaryGroup: string): TemplateVariable[] => [
	buildTemplateVariable(
		'annotations',
		TemplateVariableType.map,
		TemplateVariableGroup.annotations,
		summaryGroup,
	),
	buildTemplateVariable(
		'annotations.summary',
		TemplateVariableType.string,
		TemplateVariableGroup.annotations,
	),
	buildTemplateVariable(
		'annotations.description',
		TemplateVariableType.string,
		TemplateVariableGroup.annotations,
	),
];

export function templateVariablesFixture(
	groupByKeys: string[],
	alertType?: string,
): TemplateVariables {
	const link = alertType ? LINK_VARIABLES[alertType] : undefined;
	const labelKeys = groupByKeys.map((key) =>
		buildTemplateVariable(
			`labels.${key}`,
			TemplateVariableType.string,
			TemplateVariableGroup.labels,
		),
	);
	return {
		titleVariables: [
			...TITLE_ONLY_VARIABLES,
			...RULE_VARIABLES,
			buildTemplateVariable(
				'external_url',
				TemplateVariableType.string,
				TemplateVariableGroup.notification,
				'Base URL of this SigNoz instance',
			),
			buildTemplateVariable(
				'labels',
				TemplateVariableType.map,
				TemplateVariableGroup.labels,
				'Labels of all alerts in the notification; values differing across alerts are joined with commas',
			),
			...labelKeys,
			buildTemplateVariable(
				'common_labels',
				TemplateVariableType.map,
				TemplateVariableGroup.labels,
				'Labels with the same value on every alert in the notification',
			),
			buildTemplateVariable(
				'group_labels',
				TemplateVariableType.map,
				TemplateVariableGroup.labels,
				'Labels the notification is grouped by',
			),
			...annotationVariables('Annotations of all alerts in the notification'),
			buildTemplateVariable(
				'common_annotations',
				TemplateVariableType.map,
				TemplateVariableGroup.annotations,
				'Annotations with the same value on every alert in the notification',
			),
		],
		bodyVariables: [
			...BODY_ALERT_VARIABLES,
			...RULE_VARIABLES,
			buildTemplateVariable(
				'threshold',
				TemplateVariableType.string,
				TemplateVariableGroup.rule,
				'Shortcut for rule.threshold.value',
			),
			...(link ? [link] : []),
			buildTemplateVariable(
				'labels',
				TemplateVariableType.map,
				TemplateVariableGroup.labels,
				'Labels of this alert',
			),
			...labelKeys,
			...annotationVariables('Annotations of this alert'),
		],
	};
}
