import {
	useGetDashboardV2,
	useGetSystemDashboard,
} from 'api/generated/services/dashboard';

import type { SavedPanelInput } from './schemas';
import type { UseSavedPanelDashboardReturn } from './types';

// The dashboard page shares this cache entry and keeps it fresh itself: a refetch would reset its grid.
const KEEP_CACHED = { staleTime: Infinity, refetchOnMount: false };

export function useSavedPanelDashboard({
	dashboardId,
	systemName,
}: SavedPanelInput): UseSavedPanelDashboardReturn {
	const saved = useGetDashboardV2(
		{ id: dashboardId ?? '' },
		{ query: { ...KEEP_CACHED, enabled: Boolean(dashboardId) } },
	);
	const system = useGetSystemDashboard(
		{ name: systemName ?? '' },
		{ query: { ...KEEP_CACHED, enabled: Boolean(systemName) } },
	);
	const { data, isLoading } = systemName ? system : saved;

	return { spec: data?.data.spec, isLoading };
}
