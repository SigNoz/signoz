import type { QueryClient } from '@tanstack/react-query';
import { getListDashboardsForUserV2QueryOptions } from 'api/generated/services/dashboard';
import { fetchIsGranted } from 'lib/authz/hooks/useAuthZ/fetchIsGranted';
import {
	DashboardCreatePermission,
	DashboardListPermission,
} from 'lib/authz/hooks/useAuthZ/permissions/dashboard.permissions';

import { DEFAULT_LIST_PARAMS } from './constants/listParams';

const PREFETCH_STALE_TIME_MS = 10_000;

/** Loads what the dashboards list opens on: its permissions and first page. */
export async function prefetchDashboardsList(
	queryClient: QueryClient,
): Promise<void> {
	const [canList] = await Promise.all([
		fetchIsGranted(queryClient, [DashboardListPermission]),
		fetchIsGranted(queryClient, [DashboardCreatePermission]),
	]);
	if (canList) {
		await queryClient.prefetchQuery(
			getListDashboardsForUserV2QueryOptions(DEFAULT_LIST_PARAMS, {
				query: { staleTime: PREFETCH_STALE_TIME_MS },
			}),
		);
	}
}
