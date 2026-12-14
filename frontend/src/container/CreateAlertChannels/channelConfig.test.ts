import { AlertmanagertypesGettableNotificationChannelDTO } from 'api/generated/services/sigNoz.schemas';

import {
	isTemplateField,
	toChannelConfig,
	toPostableChannel,
} from './channelConfig';
import { toChannelFormState } from './channelFormValues';
import {
	ChannelFormValues,
	ChannelKind,
	JiraDeployment,
	WebhookAuth,
} from './types';

const slackValues: ChannelFormValues = {
	name: 'prod alerts',
	apiUrl: 'https://hooks.slack.com/services/T/B/X',
	channel: '#alerts',
	title: 'title template',
	titleLink: 'https://signoz.io',
	text: 'body template',
	pretext: 'pretext',
	fallback: 'fallback',
	footer: 'footer',
	color: 'danger',
	fields: [{ title: 'env', value: 'prod', short: true }],
	actions: [{ type: 'button', text: 'Runbook', url: 'https://runbook' }],
	sendResolved: true,
};

describe('toChannelConfig', () => {
	it('sends every field the slack spec models, new ones included', () => {
		expect(toChannelConfig(ChannelKind.slack, slackValues)).toStrictEqual({
			kind: 'slack',
			spec: {
				apiUrl: 'https://hooks.slack.com/services/T/B/X',
				channel: '#alerts',
				title: 'title template',
				titleLink: 'https://signoz.io',
				text: 'body template',
				pretext: 'pretext',
				fallback: 'fallback',
				footer: 'footer',
				color: 'danger',
				fields: [{ title: 'env', value: 'prod', short: true }],
				actions: [{ type: 'button', text: 'Runbook', url: 'https://runbook' }],
				sendResolved: true,
			},
		});
	});

	it('drops what a user left blank but keeps a false they chose', () => {
		expect(
			toChannelConfig(ChannelKind.webhook, {
				url: 'https://example.com/hook',
				username: '',
				password: undefined,
				bearerToken: '',
				sendResolved: false,
			}),
		).toStrictEqual({
			kind: 'webhook',
			spec: { url: 'https://example.com/hook', sendResolved: false },
		});
	});

	it.each([
		[WebhookAuth.none, {}],
		[WebhookAuth.basic, { username: 'u', password: 'p' }],
		[WebhookAuth.bearer, { bearerToken: 't' }],
	])('sends only the %s webhook credentials', (webhookAuth, credentials) => {
		expect(
			toChannelConfig(ChannelKind.webhook, {
				url: 'https://example.com/hook',
				webhookAuth,
				username: 'u',
				password: 'p',
				bearerToken: 't',
			}).spec,
		).toStrictEqual({ url: 'https://example.com/hook', ...credentials });
	});

	it('drops an attachment list the user emptied instead of sending []', () => {
		expect(
			toChannelConfig(ChannelKind.slack, {
				...slackValues,
				fields: [],
				actions: [],
			}).spec,
		).not.toHaveProperty('fields');
	});

	it.each(Object.values(ChannelKind))('stamps the config as %s', (kind) => {
		expect(toChannelConfig(kind, slackValues).kind).toBe(kind);
	});

	it('sends only the selected kind s fields, not another kind s leftovers', () => {
		const config = toChannelConfig(ChannelKind.msteams, {
			webhookUrl: 'https://teams.example.com/hook',
			title: 'shared title',
			routingKey: 'pagerduty-key',
			apiUrl: 'https://hooks.slack.com/services/T/B/X',
		});

		expect(config.spec).toStrictEqual({
			webhookUrl: 'https://teams.example.com/hook',
			title: 'shared title',
		});
	});
});

describe('toPostableChannel', () => {
	it('lets the api generate the immutable name from the display name', () => {
		expect(toPostableChannel(ChannelKind.slack, slackValues)).toMatchObject({
			generateName: true,
			displayName: 'prod alerts',
		});
	});

	it('leaves the display name out of the spec', () => {
		expect(
			toPostableChannel(ChannelKind.slack, slackValues).config.spec,
		).not.toHaveProperty('name');
	});
});

describe('toChannelFormState', () => {
	it('round-trips a channel back into the form it was built from', () => {
		const channel = {
			id: '1',
			name: 'prod-alerts',
			displayName: 'prod alerts',
			createdAt: '2026-09-01T00:00:00Z',
			updatedAt: '2026-09-01T00:00:00Z',
			config: toChannelConfig(ChannelKind.slack, slackValues),
		} as AlertmanagertypesGettableNotificationChannelDTO;

		const { kind, values } = toChannelFormState(channel);

		expect(kind).toBe(ChannelKind.slack);
		expect(toChannelConfig(kind, values)).toStrictEqual(channel.config);
		expect(values.name).toBe('prod alerts');
	});
});

describe('jira reopen duration', () => {
	it.each([
		['72h', '3d'],
		['1440m', '1d'],
		['7d', '1w'],
		['90m', '1h30m'],
		['3d', '3d'],
	])('sends %s as %s, the only spelling the api accepts back', (typed, sent) => {
		expect(
			toChannelConfig(ChannelKind.jira, {
				deployment: JiraDeployment.cloud,
				site: 'https://acme.atlassian.net',
				project: 'OPS',
				issueType: 'Task',
				auth: { email: 'a@b.c', apiToken: 'tok' },
				reopenDuration: typed,
			}).spec,
		).toMatchObject({ reopenDuration: sent });
	});

	it.each(['tomorrow', '30m1h'])(
		'leaves %s, which it cannot parse, for the validator to reject',
		(typed) => {
			expect(
				toChannelConfig(ChannelKind.jira, { reopenDuration: typed }).spec,
			).toMatchObject({ reopenDuration: typed });
		},
	);
});

describe('jira deployment', () => {
	const base = {
		site: 'https://jira.acme.com',
		project: 'OPS',
		issueType: 'Task',
	};

	it('sends cloud with email and api token under auth, never the pat', () => {
		expect(
			toChannelConfig(ChannelKind.jira, {
				...base,
				deployment: JiraDeployment.cloud,
				auth: { email: 'a@b.c', apiToken: 'tok', pat: 'stale-pat' },
			}).spec,
		).toStrictEqual({
			...base,
			deployment: 'cloud',
			auth: { email: 'a@b.c', apiToken: 'tok' },
		});
	});

	it('sends selfhosted with the pat under auth, never email or api token', () => {
		expect(
			toChannelConfig(ChannelKind.jira, {
				...base,
				deployment: JiraDeployment.selfhosted,
				auth: { email: 'stale@b.c', apiToken: 'stale', pat: 'pat-1' },
			}).spec,
		).toStrictEqual({
			...base,
			deployment: 'selfhosted',
			auth: { pat: 'pat-1' },
		});
	});

	it('drops blank credentials inside auth', () => {
		expect(
			toChannelConfig(ChannelKind.jira, {
				...base,
				deployment: JiraDeployment.cloud,
				auth: { email: 'a@b.c', apiToken: '' },
			}).spec,
		).toStrictEqual({
			...base,
			deployment: 'cloud',
			auth: { email: 'a@b.c' },
		});
	});
});

describe('isTemplateField', () => {
	it.each([
		[ChannelKind.slack, 'text', true],
		[ChannelKind.telegram, 'message', true],
		[ChannelKind.pagerduty, 'description', true],
		[ChannelKind.slack, 'description', false],
		[ChannelKind.webhook, 'title', false],
	] as const)('%s %s → %s', (kind, field, expected) => {
		expect(isTemplateField(kind, field)).toBe(expected);
	});
});
