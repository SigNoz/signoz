import type { Meta, StoryObj } from '@storybook/react-vite';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';

import {
	type AIConnectorsArgs,
	aiConnectorsMocks,
} from './AIConnectors.stories.mocks';
import {
	openConnectDialog,
	openConnectionDrawer,
	openCredentialRotation,
} from './__story_mockdata__/aiConnectors.play';

import SettingsPage from '../../Settings';

const pageStory = storyMocks(aiConnectorsMocks, { layout: 'app' });

/**
 * The external MCP servers Noz can query beside SigNoz: the connections the
 * workspace has, each with its status and tools, and the catalog to connect a
 * new one from. Follows the legacy admin role: everyone else gets a read-only view.
 *
 * Route: `/settings/ai-connectors`.
 */
const meta = {
	title: 'Pages/Settings/AI Connectors',
	tags: ['role-gated', 'play'],
	component: SettingsPage,
	...pageStory,
	args: { ...pageStory.args, noz: true },
	parameters: { ...pageStory.parameters },
} satisfies Meta<AIConnectorsArgs>;

export default meta;

type Story = StoryObj<AIConnectorsArgs>;

/** Two Datadog connections, both healthy, above the catalog. */
export const Default: Story = {};

/** A workspace that has connected nothing yet: the catalog and an empty list. */
export const Empty: Story = {
	args: { connections: 0 },
};

/** A member who is not an admin: the list to read, nothing to connect or change. */
export const Viewer: Story = {
	args: { access: 'viewer' },
};

/** The Connect Datadog modal: region, auth method, keys, and the docs link. */
export const ConnectDatadog: Story = {
	play: openConnectDialog,
};

/**
 * A connection's drawer: its settings, credentials, and the per-tool approval
 * policies, ten tools to a page.
 */
export const ConnectionDrawer: Story = {
	play: openConnectionDrawer,
};

/** The drawer's credential rotation form, for the connection's current auth method. */
export const RotateCredentials: Story = {
	play: openCredentialRotation,
};
