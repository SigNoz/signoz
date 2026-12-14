import type { Meta, StoryObj } from '@storybook/react-vite';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';

import {
	type AIConnectorsArgs,
	aiConnectorsMocks,
	CREATE_CONNECTOR,
	DELETE_CONNECTOR,
	LIST_CONNECTOR,
	READ_CONNECTOR,
	UPDATE_CONNECTOR,
} from '../AIConnectors.stories.mocks';
import {
	expectCreateDenied,
	expectDeleteDenied,
	expectListDenied,
	expectReadDenied,
	expectUpdateDenied,
} from '../__story_mockdata__/aiConnectors.authz.play';

import SettingsPage from '../../../Settings';

const pageStory = storyMocks(aiConnectorsMocks, { layout: 'app' });

/**
 * The AI Connectors tab with one permission missing at a time. Every story here
 * is an admin who is denied exactly what its name says, so what goes with a
 * permission is what the story shows.
 *
 * Route: `/settings/ai-connectors`.
 */
const meta = {
	title: 'Pages/Settings/AI Connectors/Authz',
	tags: ['authz', 'play'],
	component: SettingsPage,
	...pageStory,
	args: { ...pageStory.args, noz: true },
	parameters: { ...pageStory.parameters },
} satisfies Meta<AIConnectorsArgs>;

export default meta;

type Story = StoryObj<AIConnectorsArgs>;

/** The full-page denial takes the page's place. */
export const NoList: Story = {
	args: { revoked: [LIST_CONNECTOR] },
	play: expectListDenied,
};

/** The connections stay in view, with every Connect button locked. */
export const NoCreate: Story = {
	args: { revoked: [CREATE_CONNECTOR] },
	play: expectCreateDenied,
};

/** The row stays in the list, with the button that opens its drawer locked. */
export const NoRead: Story = {
	args: { revoked: [READ_CONNECTOR] },
	play: expectReadDenied,
};

/** Test and Refresh are locked, and the row offers View rather than Configure. */
export const NoUpdate: Story = {
	args: { revoked: [UPDATE_CONNECTOR] },
	play: expectUpdateDenied,
};

/** The drawer opens, with Delete Connection locked. */
export const NoDelete: Story = {
	args: { revoked: [DELETE_CONNECTOR] },
	play: expectDeleteDenied,
};
