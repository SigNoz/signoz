import { useEffect } from 'react';
import { Typography } from '@signozhq/ui/typography';
import logEvent from 'api/common/logEvent';
import Spinner from 'components/Spinner';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import DashboardContainer from 'pages/DashboardPage/DashboardContainer';
import { EMBEDDED } from 'pages/DashboardPage/DashboardContainer/controls/presets';

import { SYSTEM_DASHBOARD_NAME } from './constants';
import {
	SYSTEM_DASHBOARD_QUERY_SOURCE,
	useSystemDashboard,
} from './hooks/useSystemDashboard';
import styles from './Overview.module.scss';

function Overview(): JSX.Element {
	const { dashboard, isLoading, isError, error, refetch } = useSystemDashboard();

	useEffect(() => {
		void logEvent('AI Observability Overview: Page visited', {});
	}, []);

	// The container's id is made up; this kind gets no fetch hint, so the assistant won't try it.
	useAssistantContext({
		root: {
			kind: 'system_dashboard',
			resourceId: SYSTEM_DASHBOARD_NAME,
			resourceName: dashboard?.spec.display.name,
		},
	});

	const renderContent = (): JSX.Element => {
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
						{error?.response?.data?.error?.message ?? error?.message}
					</Typography>
				</div>
			);
		}

		return (
			<DashboardContainer
				dashboard={dashboard}
				refetch={refetch}
				querySource={SYSTEM_DASHBOARD_QUERY_SOURCE}
				readOnly
				controls={EMBEDDED}
			/>
		);
	};

	return (
		<div className={styles.overview} data-testid="llm-observability-overview">
			{renderContent()}
		</div>
	);
}

export default Overview;
