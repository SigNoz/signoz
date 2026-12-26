import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import {
	getTraceV4QueryOptions,
	TRACE_PREFETCH_STALE_TIME_MS,
} from './getTraceV4QueryOptions';

/** Loads a trace into the cache entry its page opens on for a `?spanId=` link. */
export function usePrefetchTrace(): (traceId: string, spanId: string) => void {
	const queryClient = useQueryClient();

	return useCallback(
		(traceId, spanId) => {
			if (!traceId) {
				return;
			}
			void queryClient.prefetchQuery({
				...getTraceV4QueryOptions({
					traceId,
					selectedSpanId: spanId,
					uncollapsedSpans: [],
					isSelectedSpanIDUnCollapsed: spanId !== '',
				}),
				staleTime: TRACE_PREFETCH_STALE_TIME_MS,
			});
		},
		[queryClient],
	);
}
