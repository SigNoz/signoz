import { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
import { AlertTypes } from 'types/api/alerts/alertTypes';

/** Anomaly rules are saved as metric rules, so they take the metric default. */
export const TEMPLATE_ALERT_TYPE: Record<AlertTypes, RuletypesAlertTypeDTO> = {
	[AlertTypes.METRICS_BASED_ALERT]: RuletypesAlertTypeDTO.METRIC_BASED_ALERT,
	[AlertTypes.ANOMALY_BASED_ALERT]: RuletypesAlertTypeDTO.METRIC_BASED_ALERT,
	[AlertTypes.LOGS_BASED_ALERT]: RuletypesAlertTypeDTO.LOGS_BASED_ALERT,
	[AlertTypes.TRACES_BASED_ALERT]: RuletypesAlertTypeDTO.TRACES_BASED_ALERT,
	[AlertTypes.EXCEPTIONS_BASED_ALERT]:
		RuletypesAlertTypeDTO.EXCEPTIONS_BASED_ALERT,
	[AlertTypes.AI_TRACES_BASED_ALERT]:
		RuletypesAlertTypeDTO.AI_TRACES_BASED_ALERT,
};

export const INTRO_POINTS = [
	'The alert name is the notification title. Variables such as $labels.service.name are filled in when it fires.',
	'The notification message is the body every channel receives, rendered for each one.',
	'Channels no longer carry their own title and body, and summary and description are replaced by the message.',
];

export const TEMPLATES_DOCS_URL =
	'https://signoz.io/docs/alerts-management/notification-templates/';

export const PREVIEW_STATUS_ITEMS = [
	{ value: 'firing', label: 'Firing', testId: 'template-preview-status-firing' },
	{
		value: 'resolved',
		label: 'Resolved',
		testId: 'template-preview-status-resolved',
	},
];
