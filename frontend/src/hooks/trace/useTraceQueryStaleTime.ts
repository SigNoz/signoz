import { useQueryClient } from 'react-query';
import type { GetTraceSummary200 } from 'api/generated/services/sigNoz.schemas';
import { getGetTraceSummaryQueryKey } from 'api/generated/services/tracedetail';

const TRACE_QUERY_STALE_TIME_MS = 5 * 60 * 1000;

/** Spans can still arrive this long after a trace's last span ends. */
const RECENT_TRACE_MS = 5 * 60 * 1000;

/**
 * A trace's queries serve the cache only once its summary shows it settled: no
 * missing spans, and fetched long enough after the last span ended for late
 * spans to have arrived. Missing spans alone miss a root that arrived before
 * its children. Without a cached summary, each open refetches.
 */
export function useTraceQueryStaleTime(traceId: string): number {
	const queryClient = useQueryClient();
	const summaryState = queryClient.getQueryState<GetTraceSummary200>(
		getGetTraceSummaryQueryKey({ traceID: traceId }),
	);
	const summary = summaryState?.data?.data;
	if (!summaryState || !summary || summary.hasMissingSpans) {
		return 0;
	}
	const isFetchedAfterIngestWindow =
		summaryState.dataUpdatedAt - summary.endTimestampMillis >= RECENT_TRACE_MS;
	return isFetchedAfterIngestWindow ? TRACE_QUERY_STALE_TIME_MS : 0;
}
