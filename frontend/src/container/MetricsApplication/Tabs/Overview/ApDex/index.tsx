import { memo, useEffect } from 'react';
import { useAppParams } from 'lib/router/useAppParams';
import Spinner from 'components/Spinner';
import styles from 'container/MetricsApplication/MetricsApplication.module.scss';
import { Card } from 'container/MetricsApplication/Cards';
import { useGetApDexSettings } from 'hooks/apDex/useGetApDexSettings';
import { useNotifications } from 'hooks/useNotifications';
import ApDexMetricsApplication from './ApDexMetricsApplication';
import { ApDexApplicationProps } from './types';

function ApDexApplication({
	handleGraphClick,
	onDragSelect,
	topLevelOperationsRoute,
	tagFilterItems,
}: ApDexApplicationProps): JSX.Element {
	const { servicename: encodedServiceName } = useAppParams<'servicename'>();
	const servicename = decodeURIComponent(encodedServiceName || '');
	const { notifications } = useNotifications();

	const { data, isLoading, error, isRefetching } =
		useGetApDexSettings(servicename);

	useEffect(() => {
		if (error) {
			notifications.error({
				message: error.getErrorCode(),
				description: error.getErrorMessage(),
			});
		}
	}, [error, notifications]);

	if (isLoading || isRefetching) {
		return (
			<Card>
				<Spinner height="40vh" tip="Loading..." />
			</Card>
		);
	}

	return (
		<Card data-testid="apdex">
			<div className={styles.graphContainer}>
				<ApDexMetricsApplication
					handleGraphClick={handleGraphClick}
					onDragSelect={onDragSelect}
					topLevelOperationsRoute={topLevelOperationsRoute}
					tagFilterItems={tagFilterItems}
					thresholdValue={data?.data[0].threshold}
				/>
			</div>
		</Card>
	);
}

export default memo(ApDexApplication);
