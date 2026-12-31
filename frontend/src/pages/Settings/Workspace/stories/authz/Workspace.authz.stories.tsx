import type { Meta, StoryObj } from '@storybook/react-vite';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import {
	checkDomainAccess,
	checkLicenseAccess,
} from '../__story_mockdata__/workspace.play';
import { workspaceMocks } from '../Workspace.stories.mocks';

import SettingsPage from '../../../Settings';

type WorkspaceArgs = PageStoryArgs<typeof workspaceMocks>;

const pageStory = storyMocks(workspaceMocks, { layout: 'app' });

/**
 * The workspace tab with one permission missing at a time. Every story here is
 * an admin denied exactly what its name says, so what goes with a permission is
 * what the story shows.
 *
 * Route: `/settings`.
 */
const meta = {
	title: 'Pages/Settings/Workspace/Authz',
	tags: ['authz', 'play'],
	component: SettingsPage,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<WorkspaceArgs>;

export default meta;

type Story = StoryObj<WorkspaceArgs>;

/**
 * Without list the workspace URL card gives way to the permission callout, and
 * the hosts request behind it is never made. The license row below still shows.
 */
export const NoDeploymentHostList: Story = {
	args: { revoked: ['list:deployment-host'] },
	play: checkDomainAccess,
};

/**
 * The workspace URL card still shows its hosts, but "Edit workspace link" is
 * disabled with the denial tooltip.
 */
export const NoDeploymentHostUpdate: Story = {
	args: { revoked: ['update:deployment-host'] },
	play: checkDomainAccess,
};

/**
 * The license key row and its callout give way to the permission callout; the
 * workspace URL card stays.
 */
export const NoLicenseRead: Story = {
	args: { revoked: ['read:license'] },
	play: checkLicenseAccess,
};
