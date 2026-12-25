import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import * as Sentry from '@sentry/react';
import { Tabs } from '@signozhq/ui/tabs';
import getPipeline from 'api/pipeline/get';
import Spinner from 'components/Spinner';
import ChangeHistory from 'container/PipelinePage/Layouts/ChangeHistory';
import PipelinePage from 'container/PipelinePage/Layouts/Pipeline';
import { useNotifications } from 'hooks/useNotifications';
import ErrorBoundaryFallback from 'pages/ErrorBoundaryFallback/ErrorBoundaryFallback';
import { Pipeline } from 'types/api/pipeline/def';

import PersistentPane from './PersistentPane';

import styles from './Pipelines.module.scss';

const pipelineRefetchInterval = (
	pipelineResponse: Awaited<ReturnType<typeof getPipeline>> | undefined,
): number | false => {
	// Refetch pipeline data periodically if deployment of
	// its latest changes is not complete yet.
	const latestVersion = pipelineResponse?.payload?.history?.[0];
	const isLatestDeploymentFinished = ['DEPLOYED', 'FAILED'].includes(
		latestVersion?.deployStatus || '',
	);
	if (latestVersion && !isLatestDeploymentFinished) {
		return 3000;
	}
	return false;
};

function Pipelines(): JSX.Element {
	const { t } = useTranslation('common');
	const { notifications } = useNotifications();
	const {
		isLoading,
		data: pipelineData,
		isError,
		refetch: refetchPipelineLists,
	} = useQuery({
		queryKey: ['version', 'latest', 'pipeline'],

		queryFn: () =>
			getPipeline({
				version: 'latest',
			}),

		refetchInterval: (query) => pipelineRefetchInterval(query.state.data),
	});

	const [pipelinesPane] = useState(() => document.createElement('div'));

	useEffect(() => {
		if (pipelineData?.error && isError) {
			notifications.error({
				message: pipelineData?.error || t('something_went_wrong'),
			});
		}
	}, [isError, notifications, pipelineData?.error, t]);

	if (isLoading) {
		return <Spinner height="75vh" tip="Loading Pipelines..." />;
	}

	return (
		<Sentry.ErrorBoundary fallback={<ErrorBoundaryFallback />}>
			<Tabs
				variant="primary"
				orientation="horizontal"
				alignment="start"
				defaultValue="pipelines"
				items={[
					{
						key: 'pipelines',
						label: 'Pipelines',
						children: (
							<div className={styles.pane}>
								<PersistentPane element={pipelinesPane} />
							</div>
						),
					},
					{
						key: 'change-history',
						label: 'Change History',
						children: (
							<div className={styles.pane}>
								<ChangeHistory pipelineData={pipelineData?.payload as Pipeline} />
							</div>
						),
					},
				]}
			/>
			{createPortal(
				<PipelinePage
					refetchPipelineLists={refetchPipelineLists}
					pipelineData={pipelineData?.payload as Pipeline}
				/>,
				pipelinesPane,
			)}
		</Sentry.ErrorBoundary>
	);
}

export default Pipelines;
