import { useCallback } from 'react';
import { useQueryClient } from 'react-query';

import { getTraceV4QueryOptions } from './getTraceV4QueryOptions';

/** Loads a trace into the cache entry its page opens on for a `?spanId=` link. */
export function usePrefetchTrace(): (traceId: string, spanId: string) => void {
	const queryClient = useQueryClient();

	return useCallback(
		(traceId, spanId) => {
			if (!traceId) {
				return;
			}
			void queryClient.prefetchQuery(
				getTraceV4QueryOptions({
					traceId,
					selectedSpanId: spanId,
					uncollapsedSpans: [],
					isSelectedSpanIDUnCollapsed: spanId !== '',
				}),
			);
		},
		[queryClient],
	);
}
