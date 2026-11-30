import type { Meta, StoryObj } from '@storybook/react-vite';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';

import AuditLogs from '../AuditLogs';
import { type AuditLogsArgs, auditLogsMocks } from './AuditLogs.stories.mocks';
import {
	openAuditLogDetails,
	stepToNextAuditLog,
} from './__story_mockdata__/auditLogs.play';

const pageStory = storyMocks(auditLogsMocks, { layout: 'app' });

/**
 * The audit log explorer: who changed what in the workspace. A query bar and
 * quick filters narrow the events, the list shows them as columns, entries or
 * the raw line, and a row opens the details drawer.
 *
 * Route: `/audit-logs`.
 */
const meta = {
	title: 'Pages/Audit Logs',
	tags: ['play'],
	component: AuditLogs,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<AuditLogsArgs>;

export default meta;

type Story = StoryObj<AuditLogsArgs>;

/**
 * A page of audit events in columns: the outcome bar, time, principal, event,
 * resource and body, with every fourth event failed and the quick filters beside
 * the list.
 */
export const Default: Story = {};

/** A workspace with the auditor on but no event in the range. */
export const NoEvents: Story = {
	args: { events: 0 },
};

/** Only failed changes, each row tinted red. */
export const FailedChanges: Story = {
	args: { outcomes: 'failure' },
};

/** More than a page of events, so scrolling to the end loads the next. */
export const ManyEvents: Story = {
	args: { events: 250 },
};

/** One entry per event: body, principal and resource as labelled fields. */
export const DefaultFormat: Story = {
	args: { format: 'list' },
};

/** The raw line per event, wrapping up to the line limit. */
export const RawFormat: Story = {
	args: { format: 'raw', maxLines: 3 },
};

/** The list with the quick filters panel collapsed, offering to show it. */
export const FiltersCollapsed: Story = {
	args: { filtersPanel: false },
};

/** The page opened from a copied link: the linked log is highlighted. */
export const LinkedLog: Story = {
	args: { linkedLog: true },
};

/** A row clicked open: the drawer with the event's summary and JSON. */
export const DetailsDrawer: Story = {
	play: openAuditLogDetails,
};

/** The drawer stepped to the next event with the arrow key. */
export const NextEvent: Story = {
	play: stepToNextAuditLog,
};
