import type { Meta, StoryObj } from '@storybook/react-vite';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import OAuthConsent from '../index';
import {
	allowAccess,
	denyAccess,
} from './__story_mockdata__/oauthConsent.play';
import { oauthConsentMocks } from './OAuthConsent.stories.mocks';

type OAuthConsentArgs = PageStoryArgs<typeof oauthConsentMocks>;

const pageStory = storyMocks(oauthConsentMocks, { layout: 'app' });

/**
 * Asks a signed-in user whether an OAuth client may access SigNoz as them, then
 * sends the browser back to that client with the answer.
 *
 * Route: `/oauth/consent?req=<auth request ID>`.
 */
const meta = {
	title: 'Pages/Auth/OAuth Consent',
	tags: ['play'],
	component: OAuthConsent,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<OAuthConsentArgs>;

export default meta;

type Story = StoryObj<OAuthConsentArgs>;

/** A managed client, waiting for the user to allow or deny it. */
export const Default: Story = {};

/** A custom client, with a name long enough to wrap. */
export const CustomClient: Story = {
	args: { client: 'custom' },
};

/** Allow clicked: both buttons stay locked until the browser leaves. */
export const Allowing: Story = {
	play: allowAccess,
};

/** Deny clicked: both buttons stay locked until the browser leaves. */
export const Denying: Story = {
	play: denyAccess,
};

/** The answer could not be saved, so the user can try again. */
export const AnswerFailed: Story = {
	args: { answer: 'failed' },
	parameters: { allowConsoleErrors: true },
	play: allowAccess,
};

/** A client that needs no consent: approved without asking. */
export const Redirecting: Story = {
	args: { consentRequired: false },
};

/** An auth request that expired, was already answered or never existed. */
export const Expired: Story = {
	args: { request: 'expired' },
	parameters: { allowConsoleErrors: true },
};

/** Opened without an auth request ID in the URL. */
export const MissingRequest: Story = {
	args: { request: 'missing' },
};

/** The auth request still loading. */
export const Loading: Story = {
	args: { dataState: 'loading' },
};

/** The auth request failed to load for a reason worth retrying. */
export const Error: Story = {
	args: { dataState: 'error' },
	parameters: { allowConsoleErrors: true },
};
