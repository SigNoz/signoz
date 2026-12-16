import { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';

import type {
	CreateNotificationTemplate201,
	GetNotificationTemplate200,
	ListNotificationTemplates200,
	ListNotificationTemplatesParams,
	NotificationTemplate,
	PostableNotificationTemplate,
	UpdateNotificationTemplate200,
} from './types';

const METRICS_BODY = [
	'{{ if $alert.is_firing }}',
	'**$rule.name** is at **$value**, $rule.threshold.op the threshold of $threshold.',
	'{{ else }}',
	'**$rule.name** is back under $threshold.',
	'{{ end }}',
	'',
	'| Label | Value |',
	'| --- | --- |',
	'{{ range $key, $value := $labels }}| {{ $key }} | {{ $value }} |',
	'{{ end }}',
	'',
	'[Open alert]($rule.url)',
].join('\n');

const LOGS_BODY = [
	'{{ if $alert.is_firing }}',
	'**$value** matching logs in the last window for **$rule.name**.',
	'{{ else }}',
	'Log volume for **$rule.name** is back to normal.',
	'{{ end }}',
	'',
	'[View logs]($log.url) · [Open alert]($rule.url)',
].join('\n');

const TRACES_BODY = [
	'{{ if $alert.is_firing }}',
	'**$rule.name**: $value against a threshold of $threshold.',
	'{{ else }}',
	'**$rule.name** has recovered.',
	'{{ end }}',
	'',
	'[View traces]($trace.url) · [Open alert]($rule.url)',
].join('\n');

const EXCEPTIONS_BODY = [
	'{{ if $alert.is_firing }}',
	'**$value** exceptions for **$rule.name**.',
	'{{ else }}',
	'Exceptions for **$rule.name** are back under $threshold.',
	'{{ end }}',
	'',
	'[View exceptions]($exception.url) · [Open alert]($rule.url)',
].join('\n');

const SEEDED_AT = '2026-01-12T00:00:00Z';

const managedDefault = (
	id: string,
	name: string,
	description: string,
	alertType: RuletypesAlertTypeDTO,
	body: string,
): NotificationTemplate => ({
	id,
	name,
	description,
	body,
	alertType,
	type: 'managed',
	isDefault: true,
	createdAt: SEEDED_AT,
	updatedAt: SEEDED_AT,
});

/** One managed default per alert type, as the backend seeds each org, then custom ones. */
export const NOTIFICATION_TEMPLATE_SEEDS: NotificationTemplate[] = [
	managedDefault(
		'default-metrics',
		'Metrics default',
		'The value against the threshold, with labels as a table',
		RuletypesAlertTypeDTO.METRIC_BASED_ALERT,
		METRICS_BODY,
	),
	managedDefault(
		'default-logs',
		'Logs default',
		'The matching log count, with a logs link',
		RuletypesAlertTypeDTO.LOGS_BASED_ALERT,
		LOGS_BODY,
	),
	managedDefault(
		'default-traces',
		'Traces default',
		'The breaching value, with a traces link',
		RuletypesAlertTypeDTO.TRACES_BASED_ALERT,
		TRACES_BODY,
	),
	managedDefault(
		'default-ai-traces',
		'AI traces default',
		'The breaching value, with a traces link',
		RuletypesAlertTypeDTO.AI_TRACES_BASED_ALERT,
		TRACES_BODY,
	),
	managedDefault(
		'default-exceptions',
		'Exceptions default',
		'The exception count, with an exceptions link',
		RuletypesAlertTypeDTO.EXCEPTIONS_BASED_ALERT,
		EXCEPTIONS_BODY,
	),
	{
		id: 'tpl-oncall-brief',
		name: 'On-call brief',
		description: 'One line for pagers: what, where, how bad',
		body: '$rule.severity | $rule.name | $labels.service.name at $value',
		alertType: RuletypesAlertTypeDTO.METRIC_BASED_ALERT,
		type: 'custom',
		isDefault: false,
		createdBy: 'ops@acme.io',
		createdAt: '2026-05-25T16:40:00Z',
		updatedBy: 'ops@acme.io',
		updatedAt: '2026-05-28T09:12:00Z',
	},
	{
		id: 'tpl-payments-oncall',
		name: 'Payments on-call',
		description: 'Short body with runbook link',
		body:
			'🚨 **$labels.service.name**: $value errors in 5m\n\n[Runbook](https://wiki.example.com/payments) · [Logs]($log.url)',
		alertType: RuletypesAlertTypeDTO.LOGS_BASED_ALERT,
		type: 'custom',
		isDefault: false,
		createdBy: 'sre@acme.io',
		createdAt: '2026-04-04T09:14:00Z',
		updatedBy: 'sre@acme.io',
		updatedAt: '2026-04-04T09:14:00Z',
	},
	{
		id: 'tpl-pod-restarts',
		name: 'Kubernetes pod restarts',
		description: 'Namespace and pod of the restarting workload',
		body: [
			'**$rule.name**',
			'',
			'- Namespace: `$labels.k8s.namespace.name`',
			'- Pod: `$labels.k8s.pod.name`',
			'',
			'[Open alert]($rule.url)',
		].join('\n'),
		alertType: RuletypesAlertTypeDTO.METRIC_BASED_ALERT,
		type: 'custom',
		isDefault: false,
		createdBy: 'platform@acme.io',
		createdAt: '2026-02-28T07:30:00Z',
		updatedBy: 'ops@acme.io',
		updatedAt: '2026-06-01T11:05:00Z',
	},
];

/** How the in-memory backend answers until the API exists. */
export type MockTemplateBackendState = 'loaded' | 'loading' | 'error';

let templates: NotificationTemplate[] = [...NOTIFICATION_TEMPLATE_SEEDS];
let backendState: MockTemplateBackendState = 'loaded';

export const resetMockNotificationTemplates = (
	next: NotificationTemplate[] = NOTIFICATION_TEMPLATE_SEEDS,
	state: MockTemplateBackendState = 'loaded',
): void => {
	templates = [...next];
	backendState = state;
};

const answer = <T>(build: () => T): Promise<T> => {
	if (backendState === 'loading') {
		return new Promise<T>(() => {});
	}
	if (backendState === 'error') {
		return Promise.reject(new Error('Failed to load notification templates'));
	}
	try {
		return Promise.resolve(build());
	} catch (error) {
		return Promise.reject(error);
	}
};

/** A new default takes over from the alert type's previous one. */
const withDefault = (
	list: NotificationTemplate[],
	saved: NotificationTemplate,
): NotificationTemplate[] =>
	saved.isDefault
		? list.map((template) =>
				template.id !== saved.id &&
				template.isDefault &&
				template.alertType === saved.alertType
					? { ...template, isDefault: false }
					: template,
			)
		: list;

export const listMockNotificationTemplates = (
	params?: ListNotificationTemplatesParams,
): Promise<ListNotificationTemplates200> =>
	answer(() => ({
		status: 'success',
		data: templates.filter(
			({ alertType }) => !params?.alertType || alertType === params.alertType,
		),
	}));

export const createMockNotificationTemplate = (
	postable: PostableNotificationTemplate,
	author: string,
): Promise<CreateNotificationTemplate201> =>
	answer(() => {
		const now = new Date().toISOString();
		const created: NotificationTemplate = {
			...postable,
			id: `tpl-${Date.now()}`,
			type: 'custom',
			createdBy: author,
			createdAt: now,
			updatedBy: author,
			updatedAt: now,
		};
		templates = withDefault([created, ...templates], created);
		return { status: 'success', data: { id: created.id } };
	});

const findTemplate = (id: string): NotificationTemplate => {
	const found = templates.find((template) => template.id === id);
	if (!found) {
		throw new Error(`Notification template ${id} not found`);
	}
	return found;
};

const findCustomTemplate = (id: string): NotificationTemplate => {
	const found = findTemplate(id);
	if (found.type === 'managed') {
		throw new Error('Managed notification templates are read-only');
	}
	return found;
};

export const getMockNotificationTemplate = (
	id: string,
): Promise<GetNotificationTemplate200> =>
	answer(() => ({ status: 'success', data: findTemplate(id) }));

export const updateMockNotificationTemplate = (
	id: string,
	postable: PostableNotificationTemplate,
	author: string,
): Promise<UpdateNotificationTemplate200> =>
	answer(() => {
		const updated: NotificationTemplate = {
			...findCustomTemplate(id),
			...postable,
			updatedBy: author,
			updatedAt: new Date().toISOString(),
		};
		templates = withDefault(
			templates.map((template) => (template.id === id ? updated : template)),
			updated,
		);
		return { status: 'success', data: updated };
	});

export const deleteMockNotificationTemplate = (id: string): Promise<void> =>
	answer(() => {
		findCustomTemplate(id);
		templates = templates.filter((template) => template.id !== id);
	});
