import type { Meta, StoryObj } from '@storybook/react-vite';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';

import {
	expectDefaultKindForUnknownUrl,
	expectKindFromUrl,
	expectNewTemplateLocks,
	expectRequiredMarkers,
	openChannelTypeSelect,
	pickEmail,
	pickGoogleChat,
	pickIncidentIO,
	pickJira,
	pickJiraServiceManagementOps,
	pickMicrosoftTeams,
	pickOpsgenie,
	pickPagerDuty,
	pickTelegram,
	pickWebhook,
	saveFailingChannel,
	saveIncidentIOBearerToken,
	saveIncompleteSlackRows,
	saveTelegramWithoutCredentials,
	saveWebhookBasicAuthEmpty,
	saveWebhookBearerAuthEmpty,
	saveWithoutName,
	sendFailingTest,
	testGoogleChatRelay,
	testJiraProxySite,
	testJiraSelfHosted,
} from './__story_mockdata__/channelsNew.play';
import {
	type ChannelsNewArgs,
	channelsNewMocks,
} from './ChannelsNew.stories.mocks';

import AlertList from '../../index';

const pageStory = storyMocks(channelsNewMocks, { layout: 'app' });

/**
 * The new channel form: pick a type, fill its fields, test it, save.
 *
 * Route: `/alerts/channels/new`.
 */
const meta = {
	title: 'Pages/Alerts/Channels/New',
	tags: ['authz', 'play'],
	component: AlertList,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<ChannelsNewArgs>;

export default meta;

type Story = StoryObj<ChannelsNewArgs>;

/** A new notification channel, on the Slack form the page opens with. */
export const Default: Story = {};

/** Interaction: the channel-type Select opens its real portal-backed option list. */
export const ChannelTypeSelectOpen: Story = {
	play: openChannelTypeSelect,
};

/** Mutation: saving without a channel name shows the form's required-field feedback. */
export const InvalidRequiredFields: Story = {
	play: saveWithoutName,
};

/** Mutation: a failed test request opens the application's error feedback. */
export const TestChannelFailure: Story = {
	args: { testOutcome: 'fails' },
	// The mocked test request intentionally fails; the resulting console error is
	// the point of the story, not a regression.
	parameters: { allowConsoleErrors: true },
	play: sendFailingTest,
};

/** Mutation: a failed create request leaves the form visible with error feedback. */
export const SaveFailure: Story = {
	args: { saveOutcome: 'fails' },
	// The mocked save request intentionally fails; the resulting console error is
	// the point of the story, not a regression.
	parameters: { allowConsoleErrors: true },
	play: saveFailingChannel,
};

/** The webhook form: the URL to post to and the auth to send with it. */
export const Webhook: Story = {
	play: pickWebhook,
};

/**
 * Basic auth picked on the webhook form: the username and password show, and
 * saving with both empty asks for one of them.
 */
export const WebhookBasicAuth: Story = {
	play: saveWebhookBasicAuthEmpty,
};

/**
 * Bearer auth picked on the webhook form: only the token shows, and saving
 * without one asks for it.
 */
export const WebhookBearerAuth: Story = {
	play: saveWebhookBearerAuthEmpty,
};

/**
 * A Slack field with a title but no value, and a button with text but neither
 * a URL nor a name. Each is flagged under its row rather than sent for the API
 * to reject.
 */
export const SlackRowErrors: Story = {
	play: saveIncompleteSlackRows,
};

/** The PagerDuty form: routing key, severity and the incident details. */
export const PagerDuty: Story = {
	play: pickPagerDuty,
};

/** The Opsgenie form: the integration API key, the alert body and its priority. */
export const Opsgenie: Story = {
	play: pickOpsgenie,
};

/** The email form: the recipients and the HTML body the alert is sent as. */
export const Email: Story = {
	play: pickEmail,
};

/** The Microsoft Teams form: the channel's incoming webhook and the card text. */
export const MicrosoftTeams: Story = {
	play: pickMicrosoftTeams,
};

/** The Google Chat form: the space's incoming webhook and the message text. */
export const GoogleChat: Story = {
	play: pickGoogleChat,
};

/**
 * The Google Chat form pointed at a relay rather than `chat.googleapis.com`.
 * The API accepts any webhook URL, so the test send goes through.
 */
export const GoogleChatRelayURL: Story = {
	play: testGoogleChatRelay,
};

/**
 * The Jira form: where the issue is filed, the transitions that close and
 * reopen it, and the Atlassian account the API token belongs to.
 */
export const Jira: Story = {
	play: pickJira,
};

/**
 * The Jira form pointed at a proxy rather than an `atlassian.net` site. The API
 * accepts any site URL, so the test send goes through.
 */
export const JiraProxySite: Story = {
	play: testJiraProxySite,
};

/**
 * The Jira form switched to a self-hosted Jira: the site URL and a personal
 * access token replace the Atlassian email and API token, and the test send
 * goes through.
 */
export const JiraSelfHosted: Story = {
	play: testJiraSelfHosted,
};

/** The Jira Service Management Ops form: the API key, priority and tags. */
export const JiraServiceManagementOps: Story = {
	play: pickJiraServiceManagementOps,
};

/** The incident.io form: the alert source's events URL and its token. */
export const IncidentIO: Story = {
	play: pickIncidentIO,
};

/**
 * The incident.io form pointed at a relay, which the API accepts, with the token
 * pasted as the setup page shows it. The `Bearer ` prefix is flagged, since it
 * would be sent twice.
 */
export const IncidentIOBearerToken: Story = {
	play: saveIncidentIOBearerToken,
};

/** The Telegram form: the bot token, the chat it posts to and the message. */
export const Telegram: Story = {
	play: pickTelegram,
};

/**
 * Telegram's own required fields. The chat id is the form's first numeric field,
 * and the API treats 0 as missing, so an empty box has to report the same error
 * as a blank one rather than sending a zero.
 */
export const TelegramRequiredFields: Story = {
	play: saveTelegramWithoutCredentials,
};

/**
 * The fields the API rejects a save without are marked before anything is
 * submitted, so a long form does not have to be guessed at.
 */
export const RequiredFields: Story = {
	play: expectRequiredMarkers,
};

/**
 * The type carried in the URL. Filtering the list by a type and pressing its
 * create button lands here with `?kind=`, so the form opens on that type with
 * nothing to pick.
 */
export const KindFromUrl: Story = {
	args: { kindInUrl: 'jira' },
	play: expectKindFromUrl,
};

/**
 * A `?kind=` the app does not have. The form opens on its own default rather
 * than on an empty type, so a stale or hand-edited link still works.
 */
export const UnknownKindInUrl: Story = {
	args: { kindInUrl: 'not-a-kind' },
	play: expectDefaultKindForUnknownUrl,
};

/**
 * With notification templates on, Slack's title and text are locked with a
 * tooltip saying where they are managed; the rest of the form stays editable.
 */
export const TemplateFieldsLocked: Story = {
	args: { notificationTemplates: true },
	play: expectNewTemplateLocks,
};
