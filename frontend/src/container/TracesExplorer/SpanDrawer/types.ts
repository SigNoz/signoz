import type { TracesTableRow } from 'container/TracesExplorer/TracesTable/getFieldColumn';
import type { UseTraceWaterfallDataResult } from 'pages/TraceDetailsV3/hooks/useTraceWaterfallData';
import { SpanV3 } from 'types/api/trace/getTraceV3';

type TraceError = UseTraceWaterfallDataResult['errorFetchingTraceData'];

export type DrawerSpan = {
	span: SpanV3 | undefined;
	/** `span` is the previously shown one; the requested span is still loading. */
	isStale: boolean;
	isTraceMissing: boolean;
	/** The trace failed to load for a reason other than not existing. */
	traceError: TraceError;
};

export type UseDrawerSpanResult = DrawerSpan & {
	/** Fetched while shown, or for a span that is not a list row. */
	waterfall: UseTraceWaterfallDataResult;
};

/**
 * The highlighted row that ↑/↓ step from: the last row opened from the list. It
 * stays while the drawer shows a span outside the list. The index tells duplicate
 * rows apart.
 */
export type Anchor = { traceId: string; spanId: string; index: number };

/** The span the url opens in the drawer. */
export type OpenSpan = {
	traceId: string | null;
	spanId: string | null;
	row: TracesTableRow | null;
};

export type DebouncedSpan = OpenSpan & {
	/** The open span moved on; the drawer still shows the last one it loaded. */
	isDebouncing: boolean;
};
