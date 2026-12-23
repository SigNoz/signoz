import { useEffect, useReducer, useRef } from 'react';
import {
	useQueries,
	useQueryClient,
	type UseQueryOptions,
	type UseQueryResult,
} from 'react-query';

/**
 * `useQueries` for requests that other code may have started. The library reads
 * them while rendering and subscribes after the commit, so it never shows one
 * that settles in between. This looks again once subscribed.
 */
export function useSharedQueries<T>(
	queries: UseQueryOptions<T>[],
): UseQueryResult<T>[] {
	const queryClient = useQueryClient();
	const results = useQueries(queries);
	const [, rerender] = useReducer((count: number) => count + 1, 0);
	const mounted = useRef({ queries, results });

	useEffect(() => {
		const hasMissedUpdate = mounted.current.results.some((result, index) => {
			const { queryKey } = mounted.current.queries[index];
			const state = queryKey && queryClient.getQueryState(queryKey);
			return (
				!!state &&
				(state.dataUpdatedAt !== result.dataUpdatedAt ||
					state.errorUpdatedAt !== result.errorUpdatedAt)
			);
		});
		if (hasMissedUpdate) {
			rerender();
		}
	}, [queryClient]);

	return results;
}
