import type { Meta, StoryObj } from '@storybook/react-vite';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';

import AuditLogs from '..';
import { type AuditLogsArgs, auditLogsMocks } from './AuditLogs.stories.mocks';
import {
	filterEmailColumn,
	filterEventNameColumn,
	filterResourceKindColumn,
	keepOneEmailOfMany,
	openAuditLogDetails,
	openEditColumns,
	showMoreEmails,
} from './__story_mockdata__/auditLogs.play';
import { showSavedViewLinkControl } from '@/storybook/msw/__story_mockdata__/savedViewLink';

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

/** Every request failed. */
export const Error: Story = {
	args: { dataState: 'error' },
	// The mocked requests deliberately fail; the console errors are the state under test.
	parameters: { allowConsoleErrors: true },
};

/** The query returned a warning, shown in the toolbar. */
export const QueryWarning: Story = {
	args: { warning: true },
};

/** Failed events only. */
export const FailedChanges: Story = {
	args: { outcomes: 'failure' },
};

/** Events in the Default format. */
export const DefaultFormat: Story = {
	args: { format: 'list' },
};

/** A saved custom column set, with fields the default columns leave out. */
export const CustomColumns: Story = {
	args: { columns: 'custom' },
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

/** The Edit columns drawer open. */
export const EditColumnsOpen: Story = {
	play: openEditColumns,
};

/** The Event Name column added and filtered to one event from its header. */
export const EventNameColumnFilter: Story = {
	play: filterEventNameColumn,
};

/** The email column added and filtered to one principal from its header. */
export const EmailColumnFilter: Story = {
	play: filterEmailColumn,
};

/** The resource kind column added and filtered to one kind from its header. */
export const ResourceKindColumnFilter: Story = {
	play: filterResourceKindColumn,
};

/** The email column's filter over 40 principals: ten listed, then ten more from Show More. */
export const ManyEmailsColumnFilter: Story = {
	args: { principals: 40 },
	play: showMoreEmails,
};

/** One principal kept from the email column's filter: it is ticked on top and the rest stay unticked below. */
export const OneEmailSelectedColumnFilter: Story = {
	args: { principals: 40 },
	play: keepOneEmailOfMany,
};

/** Opened from a copied saved view link, while the view is still loading. */
export const OpeningSavedView: Story = {
	args: { savedViewLink: 'opening' },
	argTypes: showSavedViewLinkControl,
};
