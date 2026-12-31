/**
 * Sent with notification templates off when the rule has no body: the API needs
 * one, and this one carries the message the form shows.
 */
export const FALLBACK_NOTIFICATION_BODY =
	'**$rule.name** is $alert.status\n\n$annotations.description';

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
