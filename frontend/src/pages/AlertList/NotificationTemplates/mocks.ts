import type {
	CreateNotificationTemplate201,
	GetNotificationTemplate200,
	ListNotificationTemplates200,
	NotificationTemplate,
	PostableNotificationTemplate,
	UpdateNotificationTemplate200,
} from './types';

export const NOTIFICATION_TEMPLATE_SEEDS: NotificationTemplate[] = [
	{
		id: 'tpl-high-latency',
		name: 'High latency',
		title: '[{{ $alert.status | toUpper }}] $rule.name on $labels.service.name',
		body: [
			'**$rule.name** is $alert.status',
			'',
			'- Service: `$labels.service.name`',
			'- Severity: $rule.severity',
			'- Value: $alert.value (threshold $rule.threshold.value)',
			'',
			'[Open in SigNoz]($rule.url)',
		].join('\n'),
		createdBy: 'ops@acme.io',
		createdAt: '2026-04-02T09:15:00Z',
		updatedBy: 'ops@acme.io',
		updatedAt: '2026-05-20T14:40:00Z',
	},
	{
		id: 'tpl-error-rate',
		name: 'Error rate spike',
		title: '$rule.name: error rate above threshold',
		body: [
			'{{ if $alert.is_firing }}',
			'**$rule.name** is firing at $alert.value',
			'{{ else }}',
			'**$rule.name** recovered',
			'{{ end }}',
			'',
			'| Label | Value |',
			'| --- | --- |',
			'{{ range $key, $value := $labels }}| $key | $value |',
			'{{ end }}',
		].join('\n'),
		createdBy: 'sre@acme.io',
		createdAt: '2026-03-12T18:02:00Z',
		updatedBy: 'sre@acme.io',
		updatedAt: '2026-03-12T18:02:00Z',
	},
	{
		id: 'tpl-k8s-pod',
		name: 'Kubernetes pod restarts',
		title: 'Pod $labels.k8s.pod.name restarting',
		body: [
			'**$rule.name**',
			'',
			'- Namespace: `$labels.k8s.namespace.name`',
			'- Pod: `$labels.k8s.pod.name`',
			'',
			'[Open in SigNoz]($rule.url)',
		].join('\n'),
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
	return Promise.resolve(build());
};

export const listMockNotificationTemplates =
	(): Promise<ListNotificationTemplates200> =>
		answer(() => ({ status: 'success', data: [...templates] }));

export const createMockNotificationTemplate = (
	postable: PostableNotificationTemplate,
	author: string,
): Promise<CreateNotificationTemplate201> =>
	answer(() => {
		const now = new Date().toISOString();
		const created: NotificationTemplate = {
			...postable,
			id: `tpl-${Date.now()}`,
			createdBy: author,
			createdAt: now,
			updatedBy: author,
			updatedAt: now,
		};
		templates = [created, ...templates];
		return { status: 'success', data: created };
	});

const findTemplate = (id: string): NotificationTemplate => {
	const found = templates.find((template) => template.id === id);
	if (!found) {
		throw new Error(`Notification template ${id} not found`);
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
			...findTemplate(id),
			...postable,
			updatedBy: author,
			updatedAt: new Date().toISOString(),
		};
		templates = templates.map((template) =>
			template.id === id ? updated : template,
		);
		return { status: 'success', data: updated };
	});

export const deleteMockNotificationTemplate = (id: string): Promise<void> =>
	answer(() => {
		findTemplate(id);
		templates = templates.filter((template) => template.id !== id);
	});
