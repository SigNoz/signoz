import { useMemo } from 'react';
import { type QueryKey, useQuery } from 'react-query';
import type { DashboardtypesGettableDashboardV2DTO } from 'api/generated/services/sigNoz.schemas';
import { identity } from 'lodash-es';

import type { DashboardQuerySource } from '../store/slices/editContextSlice';

/**
 * The query source of a dashboard built in the frontend, never fetched: the container
 * reads it back from the cache entry this fills. `queryKey` must keep its identity.
 */
export function useBuiltDashboardSource(
	dashboard: DashboardtypesGettableDashboardV2DTO,
	queryKey: QueryKey,
): DashboardQuerySource {
	useQuery(queryKey, () => dashboard, {
		initialData: dashboard,
		staleTime: Infinity,
	});
	return useMemo(() => ({ queryKey, select: identity }), [queryKey]);
}
