import { AlertmanagertypesGettableNotificationChannelDTO } from 'api/generated/services/sigNoz.schemas';

import { toChannelConfig, toUpdatableChannel } from './channelConfig';
import { toChannelFormState } from './channelFormValues';
import { ChannelKind } from './types';

const SPECS: Record<string, Record<string, unknown>> = {
	slack: {
		apiUrl: 'https://hooks.slack.com/services/T/B/X',
		channel: '#ops',
		fields: [{ title: 'env', value: 'prod', short: true }],
		actions: [{ type: 'button', text: 'Runbook', url: 'https://runbook' }],
		sendResolved: true,
	},
	webhook: {
		url: 'https://example.com/hook',
		username: 'u',
		password: 'p',
		sendResolved: true,
	},
	email: {
		to: 'oncall@signoz.io',
		html: '<p>a</p>',
		headers: { 'X-Team': 'ops' },
		sendResolved: true,
	},
	pagerduty: {
		routingKey: 'k',
		client: 'c',
		description: 'd',
		component: 'comp',
		group: 'grp',
		class: 'cls',
		url: 'https://events.pagerduty.com',
		source: 'signoz',
		sendResolved: true,
	},
	opsgenie: {
		apiKey: 'k',
		apiUrl: 'https://api.opsgenie.com',
		source: 's',
		details: { env: 'prod' },
		sendResolved: true,
	},
	msteams: {
		webhookUrl: 'https://teams',
		sendResolved: true,
	},
	googlechat: {
		webhookUrl: 'https://chat.googleapis.com/v1/spaces/A',
		sendResolved: true,
	},
	jira: {
		deployment: 'cloud',
		site: 'https://acme.atlassian.net',
		project: 'OPS',
		issueType: 'Task',
		auth: { email: 'a@b.c', apiToken: 'tok' },
		priority: 'High',
		labels: ['one', 'two'],
		resolveTransition: 'Done',
		reopenTransition: 'Reopen',
		wontFixResolution: 'WontFix',
		reopenDuration: '3d',
		customFields: { customfield_1: 'v' },
		sendResolved: true,
	},
	jsmops: {
		apiKey: 'k',
		tags: 'prod,db',
		sendResolved: true,
	},
	incidentio: {
		url: 'https://api.incident.io/v2/alert_events/http/abc',
		token: 'tok',
		metadata: { team: 'ops' },
		sendResolved: true,
	},
	telegram: {
		apiUrl: 'https://api.telegram.org',
		botToken: '123456789:AA-token',
		chatId: -1001234567890,
		messageThreadId: 42,
		disableNotifications: true,
		sendResolved: true,
	},
};

describe('load then save round trip', () => {
	it.each(Object.keys(SPECS))('keeps every %s field', (kind) => {
		const channel = {
			id: '1',
			name: `${kind}-channel`,
			displayName: `${kind} channel`,
			createdAt: '2026-01-01T00:00:00Z',
			updatedAt: '2026-01-01T00:00:00Z',
			config: { kind, spec: SPECS[kind] },
		} as unknown as AlertmanagertypesGettableNotificationChannelDTO;

		const { kind: loadedKind, values } = toChannelFormState(channel);
		const saved = toUpdatableChannel(loadedKind, values);

		expect(loadedKind).toBe(kind as ChannelKind);
		expect(saved.config).toStrictEqual(channel.config);
	});

	it('never sends the display name inside the spec', () => {
		const config = toChannelConfig(ChannelKind.slack, {
			name: 'prod alerts',
			apiUrl: 'https://hooks.slack.com/x',
		});

		expect(config.spec).not.toHaveProperty('name');
	});
});
