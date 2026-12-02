import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentType } from 'react';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';

import AuditLogs from '../..';
import { type AuditLogsArgs, auditLogsMocks } from '../AuditLogs.stories.mocks';
import { expectReadDenied } from '../__story_mockdata__/auditLogs.play';

const READ = 'read:audit-logs';

const pageStory = storyMocks(auditLogsMocks, { layout: 'app' });

/**
 * The audit log explorer without `read`. Every query on the page reads audit
 * logs, so the whole page is refused.
 *
 * Route: `/audit-logs`.
 */
const meta = {
	title: 'Pages/Audit Logs/Authz',
	tags: ['authz', 'play'],
	// `withAuthZPage` types the page's props as an index signature; the story's
	// args are what the controls resolve to.
	component: AuditLogs as ComponentType<AuditLogsArgs>,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<AuditLogsArgs>;

export default meta;

type Story = StoryObj<AuditLogsArgs>;

/** The page refuses to render, and the denial names `read`. */
export const NoRead: Story = {
	args: { revoked: [READ] },
	play: expectReadDenied,
};
