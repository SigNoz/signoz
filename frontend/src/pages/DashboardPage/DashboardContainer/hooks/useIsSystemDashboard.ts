import { DashboardtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';

import { useDashboardFetchRequired } from './useDashboardFetchRequired';

/** The model can't fetch a system dashboard, so its panels always send their query. */
export function useIsSystemDashboard(): boolean {
	return (
		useDashboardFetchRequired().dashboard.source ===
		DashboardtypesSourceDTO.system
	);
}
