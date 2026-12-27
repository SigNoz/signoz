import { QueryClient, QueryKey } from '@tanstack/react-query';
import type { GetTraceSummary200 } from 'api/generated/services/sigNoz.schemas';
import { getGetTraceSummaryQueryKey } from 'api/generated/services/tracedetail';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import { GetTraceV4PayloadProps } from 'types/api/trace/getTraceV3';

import { TraceV4Response } from './types';

/** Spans can still arrive this long after a trace's last span ends. */
const RECENT_TRACE_MS = 5 * 60 * 1000;

/**
 * The time from which a fetch of the trace holds every span: 5 minutes after its
 * last span ends, since late spans can still arrive until then. The end time also
 * catches a root that arrived before its children, which `hasMissingSpans` misses.
 * Infinity when the summary reports missing spans, so no fetch counts as complete.
 * 0 when no summary is cached, so every cached fetch counts as complete.
 */
const getTraceSettledAt = (
	queryClient: QueryClient,
	traceId: string,
): number => {
	const summary = queryClient.getQueryData<GetTraceSummary200>(
		getGetTraceSummaryQueryKey({ traceID: traceId }),
	)?.data;
	if (!summary) {
		return 0;
	}
	return summary.hasMissingSpans
		? Infinity
		: summary.endTimestampMillis + RECENT_TRACE_MS;
};

/**
 * True when the query under `queryKey` was fetched after the trace settled, so its
 * data holds every span. A newer summary does not make an older fetch complete.
 */
export const isFetchedAfterSettle = (
	queryClient: QueryClient,
	traceId: string,
	queryKey: QueryKey,
): boolean =>
	(queryClient.getQueryState(queryKey)?.dataUpdatedAt ?? 0) >=
	getTraceSettledAt(queryClient, traceId);

/** True when the response holds every span of the trace, not a window of it. An empty or error response is not complete. */
export const isCompleteTrace = (data: TraceV4Response | undefined): boolean => {
	const totalSpansCount = data?.payload?.totalSpansCount ?? 0;
	return (
		totalSpansCount > 0 && totalSpansCount <= (data?.payload?.spans.length ?? 0)
	);
};

/**
 * The key params of a cached waterfall that holds every span of the trace, whichever
 * span it was fetched for. Skips one fetched before the trace settled: it can miss
 * spans that were still arriving.
 */
export const findCompleteWaterfallParams = (
	queryClient: QueryClient,
	traceId: string,
): Omit<GetTraceV4PayloadProps, 'traceId' | 'limit'> | undefined => {
	const complete = queryClient
		.getQueriesData<TraceV4Response>({
			queryKey: [REACT_QUERY_KEY.GET_TRACE_V4_WATERFALL, traceId],
		})
		.find(
			([queryKey, data]) =>
				isCompleteTrace(data) &&
				isFetchedAfterSettle(queryClient, traceId, queryKey),
		);
	if (!complete) {
		return undefined;
	}
	const [, , selectedSpanId, isSelectedSpanIDUnCollapsed] = complete[0];
	return {
		selectedSpanId: String(selectedSpanId),
		isSelectedSpanIDUnCollapsed: isSelectedSpanIDUnCollapsed === true,
		uncollapsedSpans: [],
	};
};
