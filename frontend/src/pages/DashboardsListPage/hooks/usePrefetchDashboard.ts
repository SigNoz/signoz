import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getGetDashboardV2QueryOptions } from 'api/generated/services/dashboard';
import { fetchIsGranted } from 'lib/authz/hooks/useAuthZ/fetchIsGranted';
import { buildDashboardReadPermission } from 'lib/authz/hooks/useAuthZ/permissions/dashboard.permissions';

const UNOPENED_CACHE_TIME_MS = 60_000;

/** Loads a dashboard into the cache entry its page reads. */
export function usePrefetchDashboard(): (id: string) => Promise<void> {
	const queryClient = useQueryClient();

	return useCallback(
		async (id) => {
			try {
				if (await fetchIsGranted(queryClient, [buildDashboardReadPermission(id)])) {
					await queryClient.prefetchQuery(
						getGetDashboardV2QueryOptions(
							{ id },
							// An opened dashboard's entry holds optimistic edits; never refetch it.
							{ query: { staleTime: Infinity, gcTime: UNOPENED_CACHE_TIME_MS } },
						),
					);
				}
			} catch {
				// The page runs the same check and shows its error.
			}
		},
		[queryClient],
	);
}
