import type { QueryClient } from '@tanstack/react-query';
import ROUTES from 'constants/routes';
import {
	DashboardCreatePermission,
	DashboardListPermission,
} from 'lib/authz/hooks/useAuthZ/permissions/dashboard.permissions';
import { RuleListChecks } from 'lib/authz/hooks/useAuthZ/permissions/rule.permissions';
import type { BrandedPermission } from 'lib/authz/hooks/useAuthZ/types';

/** Permissions the requests below wait for. */
export const ROUTE_DATA_PERMISSIONS: Partial<
	Record<string, BrandedPermission[]>
> = {
	[ROUTES.ALL_DASHBOARD]: [DashboardListPermission, DashboardCreatePermission],
	[ROUTES.LIST_ALL_ALERT]: RuleListChecks,
};

type PrefetchRouteData = (queryClient: QueryClient) => Promise<void>;

/**
 * Loads the function that requests what a sidebar page waits for before its
 * first row. A page is here when that request is known before it mounts.
 */
export const ROUTE_DATA_PREFETCH: Partial<
	Record<string, () => Promise<PrefetchRouteData>>
> = {
	[ROUTES.ALL_DASHBOARD]: async () =>
		(await import('pages/DashboardsListPage/prefetchDashboardsList'))
			.prefetchDashboardsList,
	[ROUTES.LIST_ALL_ALERT]: async () =>
		(await import('container/ListAlertRules/prefetchAlertRulesList'))
			.prefetchAlertRulesList,
	[ROUTES.APPLICATION]: async () =>
		(await import('container/ServiceApplication/prefetchServices'))
			.prefetchServices,
	[ROUTES.INFRASTRUCTURE_MONITORING_HOSTS]: async () =>
		(await import('container/InfraMonitoringHostsV2/prefetchHostsList'))
			.prefetchHostsList,
};
