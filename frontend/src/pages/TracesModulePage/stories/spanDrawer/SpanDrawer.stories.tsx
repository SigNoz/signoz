import type { Meta, StoryObj } from '@storybook/react-vite';
import { storyMocks } from '@/storybook/controls/defineStoryMocks';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import { tracesMocks } from '../TracesModulePage.stories.mocks';
import {
	clicksSpanInWaterfall,
	hoverOrdersRow,
	openSpanDetails,
	showsLogsError,
	showsMissingSpansBanner,
	showsNoLogs,
	showsSpanLogs,
	showsTraceOnlyLogs,
	showsTraceSummaryLoading,
	showsUrlSpan,
	showsWaterfallOnly,
	showsWaterfallTab,
	showsWithoutTraceSummary,
	stepToNextSpan,
} from '../__story_mockdata__/spanDrawer.play';

import TracesModulePage from '../../TracesModulePage';

type TracesArgs = PageStoryArgs<typeof tracesMocks>;

const pageStory = storyMocks(tracesMocks, { layout: 'app' });

/**
 * The span details drawer the explorer list opens on a row, with the span's trace
 * as a flame graph or a waterfall above its details. One story per state of the
 * trace views, the url, the trace summary and the Logs tab; the controls pick
 * what the drawer gets.
 *
 * Route: `/traces-explorer`.
 */
const meta = {
	title: 'Pages/Traces/Explorer/Span Drawer',
	tags: ['play'],
	component: TracesModulePage,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<TracesArgs>;

export default meta;

type Story = StoryObj<TracesArgs>;

/**
 * The drawer on a failing span: its summary with % exec time, attributes, the
 * exception event and a linked span, with up and down stepping through the page.
 */
export const Default: Story = {
	play: openSpanDetails,
};

/**
 * A hovered row with the icon at its start that opens the trace page in a new
 * tab, without opening the drawer.
 */
export const OpenTraceIcon: Story = {
	play: hoverOrdersRow,
};

/** ArrowDown with the drawer open, which moves it to the next span in the list. */
export const ArrowKeyNext: Story = {
	play: stepToNextSpan,
};

/** The Waterfall tab, which lists the trace's other spans under the open one. */
export const WaterfallTab: Story = {
	play: showsWaterfallTab,
};

/** A span clicked in the waterfall: its details open, and ↑/↓ still step from the list row. */
export const WaterfallSpanClick: Story = {
	play: clicksSpanInWaterfall,
};

/** A trace over the flame graph's span limit: only the waterfall is offered. */
export const OverFlamegraphLimit: Story = {
	args: { traceSize: 'over the flame graph limit' },
	play: showsWaterfallOnly,
};

/** A trace still ingesting: the summary reports missing spans, so a banner sits above the trace views. */
export const MissingSpans: Story = {
	args: { missingSpans: true },
	play: showsMissingSpansBanner,
};

/** A refresh or a shared link: the url opens the drawer on a list row, with ↑/↓ from it. */
export const OpenedFromUrl: Story = {
	args: { drawerUrl: 'list row' },
	play: showsUrlSpan,
};

/** The url names a span of the trace that the list doesn't show; it loads from the trace, without ↑/↓. */
export const SpanOutsideList: Story = {
	args: { drawerUrl: 'outside the list' },
	play: showsUrlSpan,
};

/** The url names a span the list doesn't show, and its trace is still loading: the span details skeleton. */
export const SpanLoading: Story = {
	args: { drawerUrl: 'outside the list', traceWaterfall: 'loading' },
	play: showsUrlSpan,
};

/** The url names a span the list doesn't show, and its trace fails to load: an error, with View full trace kept. */
export const SpanOutsideListTraceError: Story = {
	args: { drawerUrl: 'outside the list', traceWaterfall: 'error' },
	// The deliberate 500 is the state under test.
	parameters: { allowConsoleErrors: true },
	play: showsUrlSpan,
};

/** The url names a trace that doesn't exist: the trace page's not-found state. */
export const UnknownTrace: Story = {
	args: { drawerUrl: 'unknown trace' },
	// The deliberate 404s are the state under test.
	parameters: { allowConsoleErrors: true },
	play: showsUrlSpan,
};

/** The Logs tab with the span's logs, between the logs just before and after them. */
export const Logs: Story = {
	args: { spanLogs: 'span' },
	play: showsSpanLogs,
};

/** The span has no logs of its own but its trace does, so the tab points to the trace's. */
export const TraceOnlyLogs: Story = {
	args: { spanLogs: 'trace only' },
	play: showsTraceOnlyLogs,
};

/** Neither the span nor its trace has logs. */
export const NoLogs: Story = {
	args: { spanLogs: 'none' },
	play: showsNoLogs,
};

/**
 * The trace summary 404s, so the drawer speaks only for the span: no trace
 * views, no % exec time, logs over the span's own window and no trace-wide
 * logs check.
 */
export const WithoutTraceSummary: Story = {
	args: { traceSummary: 'not found', spanLogs: 'none' },
	// The deliberate 404 is the state under test.
	parameters: { allowConsoleErrors: true },
	play: showsWithoutTraceSummary,
};

/** The trace summary never answers: the Logs tab waits and its explorer link is off. */
export const TraceSummaryLoading: Story = {
	args: { traceSummary: 'loading' },
	play: showsTraceSummaryLoading,
};

/** The log queries fail while the rest of the drawer renders. */
export const LogsError: Story = {
	args: { spanLogs: 'error' },
	// The deliberate 500 is the state under test.
	parameters: { allowConsoleErrors: true },
	play: showsLogsError,
};
