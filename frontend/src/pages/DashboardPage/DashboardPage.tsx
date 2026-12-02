import { useEffect, useRef } from 'react';
import { useAppParams } from 'lib/router/useAppParams';
import { Typography } from '@signozhq/ui/typography';
import logEvent from 'api/common/logEvent';
import Spinner from 'components/Spinner';
import { withAuthZPage } from 'lib/authz/components/withAuthZ/withAuthZPage';
import {
	buildDashboardDeletePermission,
	buildDashboardReadPermission,
	buildDashboardUpdatePermission,
} from 'lib/authz/hooks/useAuthZ/permissions/dashboard.permissions';
import { DashboardDetailEvents } from 'pages/DashboardPage/constants/events';

import DashboardContainer from './DashboardContainer';
import { useDashboardFetch } from './DashboardContainer/hooks/useDashboardFetch';
import styles from './DashboardPage.module.scss';

function DashboardPage(): JSX.Element {
	const { dashboardId } = useAppParams<'dashboardId'>();

	const { dashboard, isLoading, isError, error, refetch } = useDashboardFetch(
		dashboardId || '',
	);

	// Fire once per dashboard load (re-fires on navigating to a different id).
	const openedRef = useRef<string | null>(null);
	useEffect(() => {
		if (!dashboard || openedRef.current === dashboard.id) {
			return;
		}
		openedRef.current = dashboard.id;
		const { spec } = dashboard;
		void logEvent(DashboardDetailEvents.Opened, {
			dashboardId: dashboard.id,
			dashboardName: spec.display.name,
			panelCount: Object.keys(spec.panels).length,
			variableCount: spec.variables.length,
			sectionCount: spec.layouts.length,
		});
	}, [dashboard]);

	useEffect(() => {
		if (dashboard) {
			document.title = dashboard.spec.display.name;
		}
	}, [dashboard]);

	if (isLoading) {
		return <Spinner tip="Loading dashboard..." />;
	}

	if (isError || !dashboard) {
		return (
			<div className={styles.errorState}>
				<Typography
					variant="label"
					size="large"
					weight="bold"
					color="inherit"
					as="h1"
					marginY={4}
					textOverflow="wrap"
				>
					Failed to load dashboard
				</Typography>
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="inherit"
					as="span"
					textOverflow="wrap"
				>
					{(error as Error)?.message}
				</Typography>
			</div>
		);
	}

	return <DashboardContainer dashboard={dashboard} refetch={refetch} />;
}

// Typed explicitly: the route lazy-loads this, and Loadable needs indexable props.
export default withAuthZPage<Record<string, unknown>>(DashboardPage, {
	checks: (_props, router) => [
		buildDashboardReadPermission(router.params.dashboardId ?? ''),
	],
	// Same batch as `checks`, so the controls below resolve from cache.
	preloadChecks: (_props, router) => [
		buildDashboardUpdatePermission(router.params.dashboardId ?? ''),
		buildDashboardDeletePermission(router.params.dashboardId ?? ''),
	],
	fallbackOnLoading: <Spinner tip="Loading dashboard..." />,
});
