import { useEffect, useMemo } from 'react';
import { TracesTableRow } from 'container/TracesExplorer/TracesTable/getFieldColumn';
import { StatusCodes } from 'http-status-codes';
import { useSelectedSpanId } from 'pages/TraceDetailsV3/hooks/useSelectedSpanId';
import {
	useTraceWaterfallData,
	UseTraceWaterfallDataResult,
} from 'pages/TraceDetailsV3/hooks/useTraceWaterfallData';
import { SpanV3 } from 'types/api/trace/getTraceV3';

import { useLastShownSpan } from './useLastShownSpan';
import { toSpanV3 } from './utils';

type UseDrawerSpanParams = {
	traceId: string | null;
	spanId: string | null;
	/** The list row of the open span, when it is loaded. */
	row: TracesTableRow | null;
	/** The list's first load; until it settles a missing `row` is not final. */
	isListLoading: boolean;
	isWaterfallMounted: boolean;
	/** The trace views read the same summary, so they 404 too. */
	isSummaryNotFound: boolean;
};

type UseDrawerSpanResult = {
	span: SpanV3 | undefined;
	/** `span` is the previously shown one; the requested span is still loading. */
	isStale: boolean;
	isTraceMissing: boolean;
	/** Fetched while shown, or for a span that is not a list row. */
	waterfall: UseTraceWaterfallDataResult;
};

/**
 * Picks the span to show: the waterfall's copy, else the list row's, else the
 * last span shown until the requested one loads. A span id the trace doesn't
 * have falls back to the trace's root span.
 */
export function useDrawerSpan({
	traceId,
	spanId,
	row,
	isListLoading,
	isWaterfallMounted,
	isSummaryNotFound,
}: UseDrawerSpanParams): UseDrawerSpanResult {
	const isOpen = !!traceId && !!spanId;
	const isOutsideList = !row && !isListLoading;
	const isWaterfallNeeded =
		isOpen && !isSummaryNotFound && (isWaterfallMounted || isOutsideList);
	const waterfall = useTraceWaterfallData(traceId ?? '', {
		enabled: isWaterfallNeeded,
	});
	const {
		traceData,
		allSpans,
		isFetchingTraceData,
		isPreviousData,
		errorFetchingTraceData,
		isFullDataLoaded,
		interestedSpanId,
	} = waterfall;
	const [, setSpanId] = useSelectedSpanId();

	const loadedSpan = useMemo(
		() => allSpans.find((s) => s.span_id === spanId),
		[allSpans, spanId],
	);
	const rowSpan = useMemo(() => (row ? toSpanV3(row) : undefined), [row]);
	const currentSpan = loadedSpan ?? rowSpan;

	const isSettled = isWaterfallNeeded && !isFetchingTraceData && !isPreviousData;
	// Other errors keep the pane, whose views show their own error state.
	const isTraceMissing = isSummaryNotFound
		? isOutsideList
		: isSettled &&
			(errorFetchingTraceData?.response?.status === StatusCodes.NOT_FOUND ||
				(!!traceData && allSpans.length === 0));
	// A windowed response centres on the span it was asked for, so it is final
	// only once that request has returned.
	const rootSpanId =
		isSettled &&
		!currentSpan &&
		allSpans.length > 0 &&
		(isFullDataLoaded || interestedSpanId.spanId === spanId)
			? allSpans[0].span_id
			: null;

	useEffect(() => {
		if (rootSpanId) {
			setSpanId(rootSpanId);
		}
	}, [rootSpanId, setSpanId]);

	const lastShownSpan = useLastShownSpan(currentSpan, isOpen);

	if (currentSpan) {
		return {
			span: currentSpan,
			isStale: false,
			isTraceMissing: false,
			waterfall,
		};
	}
	const isStale = !isTraceMissing && isOpen && !!lastShownSpan;
	return {
		span: isStale ? lastShownSpan : undefined,
		isStale,
		isTraceMissing,
		waterfall,
	};
}
