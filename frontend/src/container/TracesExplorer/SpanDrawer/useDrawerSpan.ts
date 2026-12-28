import { useEffect, useMemo } from 'react';
import { TracesTableRow } from 'container/TracesExplorer/TracesTable/getFieldColumn';
import { StatusCodes } from 'http-status-codes';
import { useSelectedSpanId } from 'pages/TraceDetailsV3/hooks/useSelectedSpanId';
import { useTraceWaterfallData } from 'pages/TraceDetailsV3/hooks/useTraceWaterfallData';

import { DrawerSpan, UseDrawerSpanResult } from './types';
import { useLastShownSpan } from './useLastShownSpan';
import { pickDrawerSpan, toSpanV3 } from './utils';

type UseDrawerSpanParams = {
	traceId: string | null;
	spanId: string | null;
	/** The list row of the open span, when it is loaded. */
	row: TracesTableRow | null;
	/** The list has no rows for its query yet, so a missing `row` is not final. */
	isListLoading: boolean;
	isWaterfallMounted: boolean;
	/** The trace views read the same summary, so they 404 too. */
	isSummaryNotFound: boolean;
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
		isCacheEnabled: true,
		spanId,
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
	const isNotFound =
		errorFetchingTraceData?.response?.status === StatusCodes.NOT_FOUND;
	const isTraceMissing = isSummaryNotFound
		? isOutsideList
		: isSettled && (isNotFound || (!!traceData && allSpans.length === 0));
	// Other errors keep the pane, whose views show their own error state.
	const traceError =
		isSettled && !isNotFound ? (errorFetchingTraceData ?? null) : null;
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

	const drawerSpan: DrawerSpan = pickDrawerSpan({
		traceError,
		currentSpan,
		lastShownSpan,
		isTraceMissing,
		traceId,
		spanId,
	});
	return { ...drawerSpan, waterfall };
}
