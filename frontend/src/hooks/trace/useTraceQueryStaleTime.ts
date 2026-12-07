import { useQueryClient } from 'react-query';
import type { GetTraceSummary200 } from 'api/generated/services/sigNoz.schemas';
import { getGetTraceSummaryQueryKey } from 'api/generated/services/tracedetail';

const TRACE_QUERY_STALE_TIME_MS = 5 * 60 * 1000;

/** Spans can still arrive this long after a trace's last span ends. */
const RECENT_TRACE_MS = 5 * 60 * 1000;

/**
 * A trace that may still be ingesting refetches on each open instead of
 * serving the cache: its cached summary reports missing spans, or it ended
 * recently. Missing spans alone miss a root that arrived before its children.
 */
export function useTraceQueryStaleTime(traceId: string): number {
	const queryClient = useQueryClient();
	const summary = queryClient.getQueryData<GetTraceSummary200>(
		getGetTraceSummaryQueryKey({ traceID: traceId }),
	)?.data;
	const isRecent =
		!!summary && Date.now() - summary.endTimestampMillis < RECENT_TRACE_MS;
	return summary?.hasMissingSpans || isRecent ? 0 : TRACE_QUERY_STALE_TIME_MS;
}
