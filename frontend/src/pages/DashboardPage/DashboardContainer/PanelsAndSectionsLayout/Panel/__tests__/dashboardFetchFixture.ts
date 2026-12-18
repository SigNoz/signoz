import {
	type DashboardtypesGettableDashboardV2DTO,
	DashboardtypesSourceDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { UseDashboardFetchRequiredResult } from 'pages/DashboardPage/DashboardContainer/hooks/useDashboardFetchRequired';

/** `useDashboardFetchRequired` inside a loaded dashboard with no panels or variables. */
export function dashboardFetch(
	source = DashboardtypesSourceDTO.user,
): UseDashboardFetchRequiredResult {
	const dashboard: DashboardtypesGettableDashboardV2DTO = {
		id: 'd-1',
		name: 'd-1',
		orgId: 'org',
		source,
		locked: false,
		schemaVersion: 'v6',
		tags: [],
		spec: {
			display: { name: 'Checkout overview' },
			duration: '1h',
			layouts: [],
			panels: {},
			variables: [],
		},
	};
	return { dashboard, variables: [], refetch: jest.fn() };
}
