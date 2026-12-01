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
 * The audit log explorer: query bar, quick filters, the event list and a details drawer.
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

/** Events in the Column format. */
export const Default: Story = {};

/** No events in the range. */
export const NoEvents: Story = {
	args: { events: 0 },
};

/** The first page still loading. */
export const Loading: Story = {
	args: { dataState: 'loading' },
};

/** The events request failed. */
export const Error: Story = {
	args: { dataState: 'error' },
};

/** Failed events only. */
export const FailedChanges: Story = {
	args: { outcomes: 'failure' },
};

/** More than one page of events. */
export const ManyEvents: Story = {
	args: { events: 250 },
};

/** Events in the Default format. */
export const DefaultFormat: Story = {
	args: { format: 'list' },
};

/** Events in the Raw format. */
export const RawFormat: Story = {
	args: { format: 'raw', maxLines: 3 },
};

/** Quick filters panel collapsed. */
export const FiltersCollapsed: Story = {
	args: { filtersPanel: false },
};

/** Opened from a copied link. */
export const LinkedLog: Story = {
	args: { linkedLog: true },
};

/** A row open in the drawer. */
export const DetailsDrawer: Story = {
	play: openAuditLogDetails,
};

/** The drawer stepped to the next event. */
export const NextEvent: Story = {
	play: stepToNextAuditLog,
};
