import type { Meta, StoryObj } from '@storybook/react-vite';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import { mcpServerMocks } from './McpServer.stories.mocks';
import {
	copyClientConfig,
	copyWorkspaceUrl,
	showAntigravity,
	showGrokBuild,
} from './__story_mockdata__/mcpServer.play';

import SettingsPage from '../../Settings';

type McpServerArgs = PageStoryArgs<typeof mcpServerMocks>;

const pageStory = storyMocks(mcpServerMocks, { layout: 'app' });

/**
 * Connect an MCP client with SigNoz OAuth or a service account API key.
 * Admins also see a shortcut to create a service account.
 *
 * Route: `/settings/mcp-server`.
 */
const meta = {
	title: 'Pages/Settings/MCP Server',
	tags: ['role-gated', 'play'],
	component: SettingsPage,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<McpServerArgs>;

export default meta;

type Story = StoryObj<McpServerArgs>;

/** The Claude Code command, workspace URL and instructions for both sign-in methods. */
export const Default: Story = {};

/** A link to the setup guide when the workspace has no MCP endpoint. */
export const NoMcpEndpoint: Story = {
	args: { mcpEnabled: false },
};

/** Antigravity's remote server configuration for `mcp_config.json`. */
export const Antigravity: Story = {
	play: showAntigravity,
};

/** Grok Build's install button and manual configuration. */
export const GrokBuild: Story = {
	play: showGrokBuild,
};

/** A viewer can sign in with OAuth or ask an admin for a service account key. */
export const Viewer: Story = {
	args: { access: 'viewer' },
};

/** Copy tooltips for the client configuration and workspace URL. */
export const Tooltips: Story = {
	args: { tooltipsOpen: true },
};

/** Confirmation after copying the Claude Code command. */
export const SnippetCopiedToast: Story = {
	play: copyClientConfig,
};

/** Confirmation after copying the workspace URL. */
export const InstanceUrlCopiedToast: Story = {
	play: copyWorkspaceUrl,
};
