import { useCallback, useMemo } from 'react';
import { QueryKey, useQueryClient } from '@tanstack/react-query';
import { isSameRelativeRequest } from 'utils/isSameRelativeRequest';

/**
 * `placeholderData` for a query over a relative time range: the newest cached
 * answer to the same request, shown until the current window's answer arrives.
 */
export function useLastVisitData<T>(queryKey: QueryKey): () => T | undefined {
	const queryClient = useQueryClient();
	// Callers build the key while rendering.
	const signature = JSON.stringify(queryKey);
	// eslint-disable-next-line react-hooks/exhaustive-deps
	const stableKey = useMemo(() => queryKey, [signature]);

	return useCallback(() => {
		const [newest] = queryClient
			.getQueryCache()
			.findAll({
				predicate: ({ state, queryKey: cachedKey }) =>
					state.status === 'success' && isSameRelativeRequest(stableKey, cachedKey),
			})
			.sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt);

		return newest && queryClient.getQueryData<T>(newest.queryKey);
	}, [queryClient, stableKey]);
}
