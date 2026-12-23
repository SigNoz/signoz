import { useState } from 'react';
import { useAppParams } from 'lib/router/useAppParams';
import { navigate } from 'lib/router/navigation';
import { Button } from '@signozhq/ui/button';
import { Skeleton } from '@signozhq/ui/skeleton';
import Flex from 'periscope/components/Flex/Flex';
import { Typography } from '@signozhq/ui/typography';
import ROUTES from 'constants/routes';
import { useGetIntegration } from 'hooks/Integrations/useGetIntegration';
import { useGetIntegrationStatus } from 'hooks/Integrations/useGetIntegrationStatus';
import { useGetTenantLicense } from 'hooks/useGetTenantLicense';
import { defaultTo } from 'lodash-es';
import { ArrowLeft, MoveUpRight, RotateCw } from '@signozhq/icons';

import awwSnapUrl from '@/assets/Icons/awwSnap.svg';

import CloudIntegration from '../CloudIntegration/CloudIntegration';
import { IntegrationType } from '../types';
import { INTEGRATION_TYPES } from '../constants';
import { handleContactSupport } from '../utils';
import IntegrationDetailContent from './IntegrationDetailContent';
import IntegrationDetailHeader from './IntegrationDetailHeader';
import IntergrationsUninstallBar from './IntegrationsUninstallBar';
import { ConnectionStates } from './TestConnection';
import { getConnectionStatesFromConnectionStatus } from './utils';

import './IntegrationDetailPage.styles.scss';

const cloudIntegrationTypeById: Record<string, IntegrationType> = {
	[INTEGRATION_TYPES.AWS]: IntegrationType.AWS_SERVICES,
	[INTEGRATION_TYPES.AZURE]: IntegrationType.AZURE_SERVICES,
	[INTEGRATION_TYPES.GCP]: IntegrationType.GCP_SERVICES,
};

// eslint-disable-next-line sonarjs/cognitive-complexity
function IntegrationDetailPage(): JSX.Element {
	const { integrationId } = useAppParams<{ integrationId?: string }>();
	const [activeDetailTab, setActiveDetailTab] = useState<string | null>(
		'overview',
	);

	const { data, isLoading, isFetching, refetch, isRefetching, isError } =
		useGetIntegration({
			integrationId: integrationId || '',
		});

	const { isCloudUser: isCloudUserVal } = useGetTenantLicense();

	const { data: integrationStatus, isLoading: isStatusLoading } =
		useGetIntegrationStatus({
			integrationId: integrationId || '',
		});

	const loading = isLoading || isFetching || isRefetching || isStatusLoading;
	const integrationData = data?.data.data;

	const connectionStatus = getConnectionStatesFromConnectionStatus(
		integrationData?.installation,
		defaultTo(
			integrationStatus?.data.data,
			defaultTo(integrationData?.connection_status, { logs: null, metrics: null }),
		),
	);

	if (integrationId && cloudIntegrationTypeById[integrationId]) {
		return <CloudIntegration type={cloudIntegrationTypeById[integrationId]} />;
	}

	return (
		<div className="integration-details-container">
			<Flex justify="space-between" align="center">
				<Button
					size="md"
					variant="link"
					color="secondary"
					prefix={<ArrowLeft size={14} />}
					onClick={(): void => {
						navigate(ROUTES.INTEGRATIONS);
					}}
				>
					All Integrations
				</Button>
			</Flex>

			{isError && (
				<div className="error-container">
					<div className="error-content">
						<img src={awwSnapUrl} alt="error-emoji" className="error-state-svg" />
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="inherit"
							as="span"
							textOverflow="wrap"
						>
							Something went wrong :/ Please retry or contact support.
						</Typography>
						<div className="error-btns">
							<Button
								size="md"
								variant="solid"
								color="secondary"
								onClick={(): Promise<any> => refetch()}
								prefix={<RotateCw size={14} />}
							>
								Retry
							</Button>
							<Button
								size="md"
								variant="solid"
								color="secondary"
								onClick={(): void => handleContactSupport(isCloudUserVal)}
								suffix={<MoveUpRight size={12} />}
							>
								Contact Support
							</Button>
						</div>
					</div>
				</div>
			)}

			{!isError && (
				<div className="integration-details-content-container">
					<IntegrationDetailHeader
						id={integrationId || ''}
						title={defaultTo(integrationData?.title, '')}
						description={defaultTo(integrationData?.description, '')}
						icon={defaultTo(integrationData?.icon, '')}
						connectionState={connectionStatus}
						connectionData={defaultTo(integrationStatus?.data.data, {
							logs: null,
							metrics: null,
						})}
						onUnInstallSuccess={refetch}
						setActiveDetailTab={setActiveDetailTab}
						isLoading={loading}
					/>

					{loading && (
						<div className="loading-container">
							<div className="skeleton-item">
								<Skeleton paragraph={{ rows: 5 }} />
							</div>
						</div>
					)}

					{!isError && !loading && integrationData && (
						<IntegrationDetailContent
							activeDetailTab={activeDetailTab || 'overview'}
							integrationData={integrationData}
							integrationId={integrationId || ''}
							setActiveDetailTab={setActiveDetailTab}
						/>
					)}

					{!isError &&
						!loading &&
						connectionStatus !== ConnectionStates.NotInstalled && (
							<IntergrationsUninstallBar
								integrationTitle={defaultTo(integrationData?.title, '')}
								integrationId={integrationId || ''}
								onUnInstallSuccess={refetch}
								connectionStatus={connectionStatus}
							/>
						)}
				</div>
			)}
		</div>
	);
}

export default IntegrationDetailPage;
