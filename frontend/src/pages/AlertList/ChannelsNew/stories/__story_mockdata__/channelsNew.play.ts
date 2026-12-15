/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import { expectTemplateFieldsHidden } from '../../../stories/__story_mockdata__/notificationTemplateFlag.play';
import type { ChannelsNewArgs } from '../ChannelsNew.stories.mocks';

interface PlayContext {
	canvasElement: HTMLElement;
	args: ChannelsNewArgs;
}

const selectChannelType = async (
	canvasElement: HTMLElement,
	label: RegExp,
): Promise<void> => {
	const trigger = await within(canvasElement).findByTestId(
		'channel-type-select',
	);

	await userEvent.click(trigger);
	await userEvent.click(await screen.findByRole('option', { name: label }));
	await within(trigger).findByText(label);
};

const fillName = async (
	canvasElement: HTMLElement,
	name: string,
): Promise<void> => {
	await userEvent.type(
		await within(canvasElement).findByTestId('channel-name-textbox-field'),
		name,
	);
};

const sendTest = async (canvasElement: HTMLElement): Promise<void> => {
	const test = within(canvasElement).getByTestId('test-channel-button');

	await waitFor(() => expect(test).toHaveAttribute('aria-disabled', 'false'));
	await userEvent.click(test);
	await screen.findByText('An alert has been sent to this channel');
};

export const openChannelTypeSelect = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await userEvent.click(
		await within(canvasElement).findByTestId('channel-type-select'),
	);
	await screen.findByRole('listbox');
};

export const saveWithoutName = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	const canvas = within(canvasElement);

	// Save stays off until the form is touched, so filling the webhook first is
	// how a missing name is reached.
	await userEvent.type(
		await canvas.findByTestId('webhook-url-textbox-field'),
		'https://hooks.slack.com/services/T/B/X',
	);
	await userEvent.click(canvas.getByTestId('save-channel-button'));

	await screen.findByText('Channel name is mandatory');
};

export const sendFailingTest = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (args.testOutcome !== 'fails') {
		return;
	}

	const canvas = within(canvasElement);

	await userEvent.type(
		await canvas.findByTestId('channel-name-textbox-field'),
		'Storybook channel',
	);
	await userEvent.type(
		await canvas.findByTestId('webhook-url-textbox-field'),
		'https://hooks.slack.com/services/storybook',
	);
	await userEvent.click(await canvas.findByTestId('test-channel-button'));
	await screen.findByText('Storybook forced channel failure');
};

export const saveFailingChannel = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (args.saveOutcome !== 'fails') {
		return;
	}

	const canvas = within(canvasElement);

	await userEvent.type(
		await canvas.findByTestId('channel-name-textbox-field'),
		'Storybook channel',
	);
	await userEvent.type(
		await canvas.findByTestId('webhook-url-textbox-field'),
		'https://hooks.slack.com/services/storybook',
	);
	await userEvent.click(await canvas.findByTestId('save-channel-button'));
	await screen.findByText('Storybook forced channel failure');
};

export const pickWebhook = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await selectChannelType(canvasElement, /^Webhook$/);
};

export const saveWebhookBasicAuthEmpty = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	const canvas = within(canvasElement);

	await selectChannelType(canvasElement, /^Webhook$/);
	await fillName(canvasElement, 'alerts-webhook');
	await userEvent.type(
		canvas.getByTestId('webhook-url-textbox-field'),
		'https://example.com/hook',
	);
	await userEvent.click(canvas.getByTestId('webhook-auth-radio-item-basic'));
	await userEvent.click(canvas.getByTestId('save-channel-button'));

	await canvas.findByText('Enter a username or password');
	await expect(
		canvas.queryByTestId('webhook-bearer-token-textbox-field'),
	).not.toBeInTheDocument();
};

export const saveWebhookBearerAuthEmpty = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	const canvas = within(canvasElement);

	await selectChannelType(canvasElement, /^Webhook$/);
	await fillName(canvasElement, 'alerts-webhook');
	await userEvent.type(
		canvas.getByTestId('webhook-url-textbox-field'),
		'https://example.com/hook',
	);
	await userEvent.click(canvas.getByTestId('webhook-auth-radio-item-bearer'));
	await userEvent.click(canvas.getByTestId('save-channel-button'));

	await canvas.findByText('Enter a bearer token');
	await expect(
		canvas.queryByTestId('webhook-username-textbox-field'),
	).not.toBeInTheDocument();
};

export const saveIncompleteSlackRows = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	const canvas = within(canvasElement);

	await fillName(canvasElement, 'alerts-slack');
	await userEvent.type(
		canvas.getByTestId('webhook-url-textbox-field'),
		'https://hooks.slack.com/services/T/B/X',
	);
	await userEvent.click(canvas.getByTestId('slack-field-add'));
	await userEvent.type(
		canvas.getByTestId('slack-field-title-0-field'),
		'Region',
	);
	await userEvent.click(canvas.getByTestId('slack-action-add'));
	await userEvent.type(
		canvas.getByTestId('slack-action-text-0-field'),
		'Dashboard',
	);
	await userEvent.click(canvas.getByTestId('save-channel-button'));

	await canvas.findByText('Enter a value for this field');
	await canvas.findByText('Enter a URL or a name for this button');
};

export const pickPagerDuty = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await selectChannelType(canvasElement, /^Pagerduty$/);
};

export const pickOpsgenie = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await selectChannelType(canvasElement, /^Opsgenie$/);
};

export const pickEmail = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await selectChannelType(canvasElement, /^Email$/);
};

export const pickMicrosoftTeams = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await selectChannelType(canvasElement, /^Microsoft Teams$/);
};

export const pickGoogleChat = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await selectChannelType(canvasElement, /^Google Chat$/);
};

export const testGoogleChatRelay = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await selectChannelType(canvasElement, /^Google Chat$/);
	await fillName(canvasElement, 'alerts-google-chat');
	await userEvent.type(
		within(canvasElement).getByTestId('webhook-url-textbox-field'),
		'http://chat-relay.internal/v1/spaces/OPS/messages',
	);

	await sendTest(canvasElement);
};

export const pickJira = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await selectChannelType(canvasElement, /^Jira$/);
};

export const testJiraProxySite = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	const canvas = within(canvasElement);

	await selectChannelType(canvasElement, /^Jira$/);
	await fillName(canvasElement, 'alerts-jira');
	await userEvent.type(
		canvas.getByTestId('jira-site-textbox-field'),
		'https://jira-proxy.acme.internal',
	);
	await userEvent.type(
		canvas.getByTestId('jira-email-textbox-field'),
		'ops@acme.io',
	);
	await userEvent.type(
		canvas.getByTestId('jira-api-token-textbox-field'),
		'token',
	);
	await userEvent.type(canvas.getByTestId('jira-project-textbox-field'), 'OPS');
	await userEvent.type(
		canvas.getByTestId('jira-issue-type-textbox-field'),
		'Bug',
	);

	await sendTest(canvasElement);
};

export const testJiraSelfHosted = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	const canvas = within(canvasElement);

	await selectChannelType(canvasElement, /^Jira$/);
	await fillName(canvasElement, 'alerts-jira-dc');
	await userEvent.click(
		canvas.getByTestId('jira-deployment-radio-item-selfhosted'),
	);
	await userEvent.type(
		canvas.getByTestId('jira-site-textbox-field'),
		'https://jira.acme.internal',
	);
	await userEvent.type(canvas.getByTestId('jira-pat-textbox-field'), 'pat');
	await userEvent.type(canvas.getByTestId('jira-project-textbox-field'), 'OPS');
	await userEvent.type(
		canvas.getByTestId('jira-issue-type-textbox-field'),
		'Task',
	);

	await sendTest(canvasElement);
};

export const pickJiraServiceManagementOps = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await selectChannelType(canvasElement, /^Jira Service Management Ops$/);
};

export const pickIncidentIO = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await selectChannelType(canvasElement, /^incident\.io$/);
};

export const saveIncidentIOBearerToken = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	const canvas = within(canvasElement);

	await selectChannelType(canvasElement, /^incident\.io$/);
	await fillName(canvasElement, 'alerts-incidentio');
	await userEvent.type(
		canvas.getByTestId('incidentio-url-textbox-field'),
		'https://incidentio-relay.internal/alerts',
	);
	await userEvent.type(
		canvas.getByTestId('incidentio-token-textbox-field'),
		'Bearer story-token',
	);
	await userEvent.click(canvas.getByTestId('save-channel-button'));

	await canvas.findByText('Paste the token only, without the Bearer prefix');
};

export const pickTelegram = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	await selectChannelType(canvasElement, /^Telegram$/);
};

export const saveTelegramWithoutCredentials = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	const canvas = within(canvasElement);

	await selectChannelType(canvasElement, /^Telegram$/);
	await userEvent.type(
		await canvas.findByTestId('channel-name-textbox-field'),
		'alerts-telegram',
	);
	await userEvent.click(await canvas.findByTestId('save-channel-button'));

	await screen.findByText(
		'Bot token is mandatory for creating a telegram channel',
	);
	await screen.findByText(
		'Chat ID is mandatory for creating a telegram channel',
	);
};

export const expectRequiredMarkers = async ({
	canvasElement,
}: PlayContext): Promise<void> => {
	const canvas = within(canvasElement);

	await expect(
		await canvas.findByTestId('channel-name-textbox-field', undefined, {
			timeout: 15_000,
		}),
	).toHaveAttribute('aria-required', 'true');
	// slack is the kind the form opens on, and its webhook URL is its one
	// required spec field
	await expect(canvas.getByTestId('webhook-url-textbox-field')).toHaveAttribute(
		'aria-required',
		'true',
	);
};

export const expectKindFromUrl = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (args.kindInUrl !== 'jira') {
		return;
	}

	const trigger = await within(canvasElement).findByTestId(
		'channel-type-select',
		undefined,
		{ timeout: 15_000 },
	);

	await within(trigger).findByText(/^Jira$/);
};

export const expectDefaultKindForUnknownUrl = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	if (args.kindInUrl === 'jira') {
		return;
	}

	const trigger = await within(canvasElement).findByTestId(
		'channel-type-select',
		undefined,
		{ timeout: 15_000 },
	);

	await within(trigger).findByText(/^Slack$/);
};

/** The form opens on the URL's kind when it knows it, Slack otherwise. */
export const expectNewTemplateFieldsHidden = async ({
	canvasElement,
	args,
}: PlayContext): Promise<void> => {
	await expectTemplateFieldsHidden(
		canvasElement,
		args.kindInUrl === 'jira' ? 'jira' : 'slack',
		args.notificationTemplates,
	);
};
