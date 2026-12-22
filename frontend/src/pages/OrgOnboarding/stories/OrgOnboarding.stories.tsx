import type { Meta, StoryObj } from '@storybook/react-vite';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import OrgOnboarding from '../OrgOnboarding';
import { orgOnboardingMocks } from './OrgOnboarding.stories.mocks';
import {
	answeredAboutSigNoz,
	answeredAboutYourOrg,
	answeredAboutYourOrgAsCloudUser,
	answeredAboutYourOrgAsSelfHosted,
	answeredAboutYourOrgAsStartingFresh,
	walkToPage,
} from './__story_mockdata__/orgOnboarding.play';

type OrgOnboardingArgs = PageStoryArgs<typeof orgOnboardingMocks>;

const pageStory = storyMocks(orgOnboardingMocks, { layout: 'app' });

/**
 * The org onboarding questionnaire, page by page, before the workspace has data.
 *
 * Route: `/onboarding`.
 */
const meta = {
	title: 'Pages/Onboarding/Questionnaire',
	tags: ['play'],
	component: OrgOnboarding,
	play: walkToPage,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<OrgOnboardingArgs>;

export default meta;

type Story = StoryObj<OrgOnboardingArgs>;

/** The first thing a new organisation sees, before any data is sent. */
export const Default: Story = {};

/** The first page with its answers filled in: Others with a typed tool, a timeline and OpenTelemetry. */
export const AboutYourOrgAnswered: Story = {
	args: { page: 'about-your-org' },
	play: answeredAboutYourOrg,
};

/** The first page for a self-hosted SigNoz user: the timeline asks about moving to Cloud and OpenTelemetry is not asked. */
export const AboutYourOrgSelfHostedUser: Story = {
	args: { page: 'about-your-org' },
	play: answeredAboutYourOrgAsSelfHosted,
};

/** The first page for a user of another SigNoz Cloud workspace: no timeline and no OpenTelemetry question, so the tool alone enables Next. */
export const AboutYourOrgCloudUser: Story = {
	args: { page: 'about-your-org' },
	play: answeredAboutYourOrgAsCloudUser,
};

/** The first page for a team starting fresh: the timeline asks when it should run in production, and OpenTelemetry is asked. */
export const AboutYourOrgStartingFresh: Story = {
	args: { page: 'about-your-org' },
	play: answeredAboutYourOrgAsStartingFresh,
};

/** Why the workspace is here: how they found SigNoz, and what they came for. */
export const AboutSigNoz: Story = {
	args: { page: 'about-signoz' },
};

/** The workspace page with its answers filled in, including the Others reason. */
export const AboutSigNozAnswered: Story = {
	args: { page: 'about-signoz' },
	play: answeredAboutSigNoz,
};

/** The scale the workspace expects, which is what sizes the plan they are offered. */
export const YourScale: Story = {
	args: { page: 'your-scale' },
};

/** The last page, where the workspace is opened up to the rest of the team. */
export const InviteTeam: Story = {
	args: { page: 'invite-team' },
};

/**
 * Saving the answers fails on the scale page. The failure is a toast and the
 * questionnaire still opens the last page.
 */
export const ProfileSaveErrorToast: Story = {
	args: { page: 'invite-team', profileUpdate: 'error' },
	// The deliberate 500 is the state under test.
	parameters: { allowConsoleErrors: true },
};
