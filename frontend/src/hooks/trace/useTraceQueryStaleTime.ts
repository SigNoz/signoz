import { useQueryClient } from 'react-query';
import type { GetTraceSummary200 } from 'api/generated/services/sigNoz.schemas';
import { getGetTraceSummaryQueryKey } from 'api/generated/services/tracedetail';

const TRACE_QUERY_STALE_TIME_MS = 5 * 60 * 1000;

/**
 * A trace whose cached summary reports missing spans may still be ingesting,
 * so its queries refetch on each open instead of serving the cache.
 */
export function useTraceQueryStaleTime(traceId: string): number {
	const queryClient = useQueryClient();
	const summary = queryClient.getQueryData<GetTraceSummary200>(
		getGetTraceSummaryQueryKey({ traceID: traceId }),
	);
	return summary?.data?.hasMissingSpans ? 0 : TRACE_QUERY_STALE_TIME_MS;
}
