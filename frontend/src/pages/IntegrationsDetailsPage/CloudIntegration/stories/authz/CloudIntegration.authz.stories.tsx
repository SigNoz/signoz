import type { Meta, StoryObj } from '@storybook/react-vite';
import ROUTES from 'constants/routes';
import { renderAtRoute } from '@/storybook/renderAtRoute';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import { cloudIntegrationMocks } from '../CloudIntegration.stories.mocks';
import {
	expectChecksFailOpen,
	expectCreateDenied,
	expectDeleteDenied,
	expectListDenied,
	expectReadDenied,
	expectUpdateDenied,
} from '../__story_mockdata__/cloudIntegration.authz.play';

import IntegrationsDetailsPage from '../../../index';

type CloudIntegrationArgs = PageStoryArgs<typeof cloudIntegrationMocks>;

const pageStory = storyMocks(cloudIntegrationMocks, { layout: 'app' });

/**
 * A cloud provider account with one permission missing at a time. Every story
 * here is an admin denied exactly what its name says. `list` decides whether the
 * page renders under its header, `read` on the selected account whether its
 * services do, and `create`, `update` and `delete` lock the buttons that send
 * those requests.
 *
 * Route: `/integrations/:provider`.
 */
const meta = {
	title: 'Pages/Integrations/Cloud Account/Authz',
	tags: ['authz', 'play'],
	component: IntegrationsDetailsPage,
	render: renderAtRoute(ROUTES.INTEGRATIONS_DETAIL, IntegrationsDetailsPage),
	...pageStory,
	// The built-in-integration lookup is expected to 404 for a cloud provider.
	parameters: { ...pageStory.parameters, allowConsoleErrors: true },
} satisfies Meta<CloudIntegrationArgs>;

export default meta;

type Story = StoryObj<CloudIntegrationArgs>;

/**
 * Everything under the header is replaced by the permission callout; the
 * breadcrumb back to Integrations stays and no account is listed.
 */
export const NoList: Story = {
	args: { revoked: ['list:cloud-integration'] },
	play: expectListDenied,
};

/**
 * The account picker and its actions stay, so another account can be chosen;
 * both service panes are replaced by the callout for the selected one.
 */
export const NoRead: Story = {
	args: { revoked: ['read:cloud-integration'] },
	play: expectReadDenied,
};

/** Add New Account is locked; with no account connected, Integrate Now is. */
export const NoCreate: Story = {
	args: { revoked: ['create:cloud-integration'] },
	play: expectCreateDenied,
};

/**
 * A switch still changes, which brings up Save, and Save is locked. On AWS the
 * settings drawer's Update Changes locks the same way once a region changes.
 */
export const NoUpdate: Story = {
	args: { revoked: ['update:cloud-integration'] },
	play: expectUpdateDenied,
};

/** Disconnect in the account settings drawer is locked. */
export const NoDelete: Story = {
	args: { revoked: ['delete:cloud-integration'] },
	play: expectDeleteDenied,
};

/**
 * The permission check failing rather than denying: everything stays open, so
 * the API decides.
 */
export const CheckFailed: Story = {
	args: { authzState: 'error' },
	play: expectChecksFailOpen,
};
