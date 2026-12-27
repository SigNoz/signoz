import { QueryKey, useQueryClient } from '@tanstack/react-query';

import { isFetchedAfterSettle } from './utils';

/** How long a query of a settled trace is served from the cache. */
const TRACE_QUERY_STALE_TIME_MS = 5 * 60 * 1000;

/**
 * Stale time for a query of the trace: 5 minutes when the cache is on and this query's
 * data was fetched after the trace settled, else 0 so each open refetches. `queryKey`
 * must be the key the query runs under.
 */
export function useTraceQueryStaleTime(
	traceId: string,
	queryKey: QueryKey,
	isCacheEnabled: boolean,
): number {
	const queryClient = useQueryClient();
	return isCacheEnabled && isFetchedAfterSettle(queryClient, traceId, queryKey)
		? TRACE_QUERY_STALE_TIME_MS
		: 0;
}
