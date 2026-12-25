import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getGetRuleByIDQueryOptions } from 'api/generated/services/rules';
import { RULE_STALE_TIME_MS } from 'constants/alerts';
import { fetchIsGranted } from 'lib/authz/hooks/useAuthZ/fetchIsGranted';
import { buildRuleReadPermission } from 'lib/authz/hooks/useAuthZ/permissions/rule.permissions';

/** Loads a rule into the cache entry the alert page reads. */
export function usePrefetchAlertRule(): (id: string) => Promise<void> {
	const queryClient = useQueryClient();

	return useCallback(
		async (id) => {
			try {
				if (await fetchIsGranted(queryClient, [buildRuleReadPermission(id)])) {
					await queryClient.prefetchQuery(
						getGetRuleByIDQueryOptions(
							{ id },
							{ query: { staleTime: RULE_STALE_TIME_MS } },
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
