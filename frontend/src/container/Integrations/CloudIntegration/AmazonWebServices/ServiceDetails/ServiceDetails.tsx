import { useCallback, useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@signozhq/ui/button';
import { toast } from '@signozhq/ui/toast';
import { Switch } from '@signozhq/ui/switch';
import { Tabs } from '@signozhq/ui/tabs';
import { Skeleton } from '@signozhq/ui/skeleton';
import logEvent from 'api/common/logEvent';
import {
	getListAccountServicesMetadataQueryKey,
	invalidateGetAccountService,
	invalidateListAccountServicesMetadata,
	useGetAccountService,
	useGetService,
	useUpdateService,
} from 'api/generated/services/cloudintegration';
import {
	CloudintegrationtypesServiceConfigDTO,
	CloudintegrationtypesServiceDTO,
	ListAccountServicesMetadata200,
} from 'api/generated/services/sigNoz.schemas';
import CloudServiceDataCollected from 'components/CloudIntegrations/CloudServiceDataCollected/CloudServiceDataCollected';
import { MarkdownRenderer } from 'components/MarkdownRenderer/MarkdownRenderer';
import ServiceDashboards from 'container/Integrations/CloudIntegration/ServiceDashboards/ServiceDashboards';
import { IntegrationType, IServiceStatus } from 'container/Integrations/types';
import useUrlQuery from 'hooks/useUrlQuery';
import AuthZButton from 'lib/authz/components/AuthZButton/AuthZButton';
import { buildCloudIntegrationUpdatePermission } from 'lib/authz/hooks/useAuthZ/permissions/cloud-integration.permissions';
import { Save, X } from '@signozhq/icons';

import S3BucketsSelector from '../S3BucketsSelector/S3BucketsSelector';

import './ServiceDetails.styles.scss';

type ServiceConfigFormValues = {
	logsEnabled: boolean;
	metricsEnabled: boolean;
	s3BucketsByRegion: Record<string, string[]>;
};
type ServiceDetailsData = CloudintegrationtypesServiceDTO & {
	status?: IServiceStatus;
};

const EMPTY_FORM_VALUES: ServiceConfigFormValues = {
	logsEnabled: false,
	metricsEnabled: false,
	s3BucketsByRegion: {},
};

const GCP_METRICS_INFO_TOOLTIP =
	'These are suggested metrics for your OpenTelemetry Collector Configuration. The metrics you actually receive may vary based on the metrics listed in your collector config.';

function getIntegrationServiceConfig(
	type: IntegrationType,
	serviceDetailsData?: ServiceDetailsData,
):
	| { logs?: { enabled?: boolean }; metrics?: { enabled?: boolean } }
	| undefined {
	const config = serviceDetailsData?.cloudIntegrationService?.config;

	if (type === IntegrationType.AWS_SERVICES) {
		return config?.aws;
	}
	if (type === IntegrationType.GCP_SERVICES) {
		return config?.gcp;
	}
	return config?.azure;
}

function getInitialFormValues(
	type: IntegrationType,
	serviceDetailsData?: ServiceDetailsData,
): ServiceConfigFormValues {
	const integrationConfig = getIntegrationServiceConfig(
		type,
		serviceDetailsData,
	);

	return {
		logsEnabled: integrationConfig?.logs?.enabled || false,
		metricsEnabled: integrationConfig?.metrics?.enabled || false,
		s3BucketsByRegion:
			type === IntegrationType.AWS_SERVICES
				? serviceDetailsData?.cloudIntegrationService?.config?.aws?.logs
						?.s3Buckets || {}
				: {},
	};
}

function getServiceConfigPayload({
	type,
	serviceId,
	logsEnabled,
	metricsEnabled,
	isLogsSupported,
	isMetricsSupported,
	s3BucketsByRegion,
}: {
	type: IntegrationType;
	serviceId: string;
	logsEnabled: boolean;
	metricsEnabled: boolean;
	isLogsSupported: boolean;
	isMetricsSupported: boolean;
	s3BucketsByRegion: Record<string, string[]>;
}): CloudintegrationtypesServiceConfigDTO {
	if (type === IntegrationType.AWS_SERVICES) {
		return {
			aws: {
				logs: {
					enabled: isLogsSupported ? logsEnabled : false,
					s3Buckets:
						serviceId === 's3sync' && isLogsSupported ? s3BucketsByRegion : {},
				},
				metrics: {
					enabled: isMetricsSupported ? metricsEnabled : false,
				},
			},
		};
	}

	// Azure and GCP share the same simple logs/metrics enable-flag shape.
	const signalConfig = {
		logs: {
			enabled: isLogsSupported ? logsEnabled : false,
		},
		metrics: {
			enabled: isMetricsSupported ? metricsEnabled : false,
		},
	};

	if (type === IntegrationType.GCP_SERVICES) {
		return { gcp: signalConfig };
	}

	return { azure: signalConfig };
}

function ServiceDetails({
	type,
}: {
	type: IntegrationType;
}): JSX.Element | null {
	const urlQuery = useUrlQuery();
	const cloudAccountId = urlQuery.get('cloudAccountId');
	const serviceId = urlQuery.get('service');
	const isReadOnly = !cloudAccountId;

	const {
		queryKey: _accountServiceQueryKey,
		data: accountServiceData,
		isLoading: isAccountServiceLoading,
	} = useGetAccountService(
		{
			cloudProvider: type,
			id: cloudAccountId || '',
			serviceId: serviceId || '',
		},
		{
			query: {
				enabled: !!serviceId && !!cloudAccountId,
				select: (response): ServiceDetailsData => response.data,
			},
		},
	);

	const {
		queryKey: _readOnlyServiceQueryKey,
		data: readOnlyServiceData,
		isLoading: isReadOnlyServiceLoading,
	} = useGetService(
		{
			cloudProvider: type,
			serviceId: serviceId || '',
		},
		{
			query: {
				enabled: !!serviceId && !cloudAccountId,
				select: (response): ServiceDetailsData => response.data,
			},
		},
	);

	const serviceDetailsData = cloudAccountId
		? accountServiceData
		: readOnlyServiceData;
	const isServiceDetailsLoading = cloudAccountId
		? isAccountServiceLoading
		: isReadOnlyServiceLoading;

	const integrationConfig = getIntegrationServiceConfig(
		type,
		serviceDetailsData,
	);
	const isServiceEnabledInPersistedConfig =
		Boolean(integrationConfig?.logs?.enabled) ||
		Boolean(integrationConfig?.metrics?.enabled);
	const serviceDetailsId = serviceDetailsData?.id;
	const isLogsSupported = serviceDetailsData?.supportedSignals?.logs || false;
	const isMetricsSupported =
		serviceDetailsData?.supportedSignals?.metrics || false;

	const {
		control,
		handleSubmit: handleFormSubmit,
		reset,
		watch,
		formState: { isDirty },
	} = useForm<ServiceConfigFormValues>({
		defaultValues: getInitialFormValues(type, serviceDetailsData),
	});

	const resetToConfig = useCallback((): void => {
		reset(getInitialFormValues(type, serviceDetailsData));
	}, [reset, serviceDetailsData, type]);

	// Ensure form state does not leak across service switches while new details load.
	useEffect(() => {
		reset(EMPTY_FORM_VALUES);
	}, [reset, serviceId]);

	useEffect(() => {
		resetToConfig();
	}, [resetToConfig, serviceDetailsId]);

	// log telemetry event on visiting details of a service.
	useEffect(() => {
		if (serviceId) {
			void logEvent(`${type} Integration: Service viewed`, {
				cloudAccountId,
				serviceId,
			});
		}
	}, [cloudAccountId, serviceId, type]);

	const { mutate: updateService, isPending: isUpdatingServiceConfig } =
		useUpdateService();

	const queryClient = useQueryClient();

	const handleDiscard = useCallback((): void => {
		resetToConfig();
	}, [resetToConfig]);

	const onSubmit = useCallback(
		async (values: ServiceConfigFormValues): Promise<void> => {
			const { logsEnabled, metricsEnabled, s3BucketsByRegion } = values;
			const shouldClearS3Buckets = serviceId === 's3sync' && !logsEnabled;
			const normalizedS3BucketsByRegion = shouldClearS3Buckets
				? {}
				: s3BucketsByRegion;
			const nextFormValues: ServiceConfigFormValues = {
				...values,
				s3BucketsByRegion: normalizedS3BucketsByRegion,
			};

			try {
				if (!serviceId || !cloudAccountId) {
					return;
				}

				const serviceConfigPayload = getServiceConfigPayload({
					type,
					serviceId,
					logsEnabled,
					metricsEnabled,
					isLogsSupported,
					isMetricsSupported,
					s3BucketsByRegion: normalizedS3BucketsByRegion,
				});

				updateService(
					{
						pathParams: {
							cloudProvider: type,
							id: cloudAccountId,
							serviceId,
						},
						data: {
							config: serviceConfigPayload,
						},
					},
					{
						onSuccess: () => {
							// Immediately sync form state to remove dirty flag and hide actions,
							// instead of waiting for the refetch to complete.
							reset(nextFormValues);

							const servicesListQueryKey = getListAccountServicesMetadataQueryKey({
								cloudProvider: type,
								id: cloudAccountId,
							});

							queryClient.setQueryData<ListAccountServicesMetadata200 | undefined>(
								servicesListQueryKey,
								(prev) => {
									if (!prev?.data?.services?.length) {
										return prev;
									}

									const isServiceEnabled = logsEnabled || metricsEnabled;

									return {
										...prev,
										data: {
											...prev.data,
											services: prev.data.services.map((service) =>
												service.id === serviceId
													? { ...service, enabled: isServiceEnabled }
													: service,
											),
										},
									};
								},
							);

							void invalidateGetAccountService(queryClient, {
								cloudProvider: type,
								id: cloudAccountId,
								serviceId,
							});

							void invalidateListAccountServicesMetadata(queryClient, {
								cloudProvider: type,
								id: cloudAccountId,
							});

							void logEvent(`${type} Integration: Service settings saved`, {
								cloudAccountId,
								serviceId,
								logsEnabled,
								metricsEnabled,
							});
						},
						onError: (error) => {
							console.error('Failed to update service config:', error);

							toast.danger('Failed to update service config', {
								action: { label: 'Dismiss' },
								description: error?.message,
							});
						},
					},
				);
			} catch (error) {
				console.error('Form submission failed:', error);
			}
		},
		[
			serviceId,
			cloudAccountId,
			updateService,
			queryClient,
			reset,
			type,
			isLogsSupported,
			isMetricsSupported,
		],
	);

	if (isServiceDetailsLoading) {
		return (
			<div className="service-details-loading">
				<Skeleton paragraph={{ rows: 5 }} />
				<Skeleton paragraph={{ rows: 5 }} />
			</div>
		);
	}

	if (!serviceDetailsData) {
		return null;
	}

	// eslint-disable-next-line sonarjs/cognitive-complexity
	const renderOverview = (): JSX.Element => {
		const logsEnabled = watch('logsEnabled');
		const s3BucketsByRegion = watch('s3BucketsByRegion');

		const hasUnsavedChanges = isDirty;

		const isS3SyncBucketsMissing =
			serviceId === 's3sync' &&
			logsEnabled &&
			(!s3BucketsByRegion || Object.keys(s3BucketsByRegion).length === 0);

		return (
			<div className="aws-service-details-overview ">
				{!isServiceDetailsLoading && (
					<form
						className="aws-service-details-overview-configuration"
						onSubmit={handleFormSubmit(onSubmit)}
					>
						{isLogsSupported && (
							<div className="aws-service-details-overview-configuration-logs">
								<div className="aws-service-details-overview-configuration-title">
									<div className="aws-service-details-overview-configuration-title-text">
										<span>Log Collection</span>
									</div>
									<div className="configuration-action">
										<Controller<ServiceConfigFormValues, 'logsEnabled'>
											control={control}
											name="logsEnabled"
											render={({ field }): JSX.Element => (
												<Switch
													color="primary"
													textPlacement="right"
													disabledTooltip={
														isReadOnly
															? 'Connect an AWS account first'
															: 'Wait for the changes to save'
													}
													value={field.value}
													disabled={isUpdatingServiceConfig || isReadOnly}
													testId="cloud-service-logs-switch"
													onChange={(checked): void => {
														field.onChange(checked);
													}}
												/>
											)}
										/>
									</div>
								</div>

								{logsEnabled && serviceId === 's3sync' && (
									<div className="aws-service-details-overview-configuration-s3-buckets">
										<Controller<ServiceConfigFormValues, 's3BucketsByRegion'>
											control={control}
											name="s3BucketsByRegion"
											render={({ field }): JSX.Element => (
												<S3BucketsSelector
													initialBucketsByRegion={field.value}
													onChange={field.onChange}
													disabled={isReadOnly}
												/>
											)}
										/>
									</div>
								)}
							</div>
						)}

						{isMetricsSupported && (
							<div className="aws-service-details-overview-configuration-metrics">
								<div className="aws-service-details-overview-configuration-title">
									<div className="aws-service-details-overview-configuration-title-text">
										<span>Metric Collection</span>
									</div>
									<div className="configuration-action">
										<Controller<ServiceConfigFormValues, 'metricsEnabled'>
											control={control}
											name="metricsEnabled"
											render={({ field }): JSX.Element => (
												<Switch
													color="primary"
													textPlacement="right"
													disabledTooltip={
														isReadOnly
															? 'Connect an AWS account first'
															: 'Wait for the changes to save'
													}
													value={field.value}
													disabled={isUpdatingServiceConfig || isReadOnly}
													testId="cloud-service-metrics-switch"
													onChange={field.onChange}
												/>
											)}
										/>
									</div>
								</div>
							</div>
						)}

						{hasUnsavedChanges && !isReadOnly && (
							<div className="aws-service-details-overview-configuration-actions">
								<Button
									disabledTooltip="Wait for the changes to save"
									variant="solid"
									color="secondary"
									testId="cloud-service-discard-btn"
									onClick={handleDiscard}
									disabled={isUpdatingServiceConfig}
									size="sm"
									prefix={<X size={14} />}
									width={100}
									type="button"
								>
									Discard
								</Button>
								<AuthZButton
									checks={
										cloudAccountId
											? [buildCloudIntegrationUpdatePermission(cloudAccountId)]
											: []
									}
									disabledTooltip={
										isS3SyncBucketsMissing ? 'Select at least one S3 bucket' : undefined
									}
									variant="solid"
									color="primary"
									size="sm"
									width={100}
									prefix={<Save size={14} />}
									testId="cloud-service-save-btn"
									type="submit"
									loading={isUpdatingServiceConfig}
								>
									Save
								</AuthZButton>
							</div>
						)}
					</form>
				)}

				<MarkdownRenderer
					variables={{}}
					markdownContent={serviceDetailsData?.overview}
					className="aws-service-details-overview-markdown"
				/>
				<ServiceDashboards
					service={serviceDetailsData}
					isInteractive={!isReadOnly && isServiceEnabledInPersistedConfig}
				/>
			</div>
		);
	};

	const renderDataCollected = (): JSX.Element => {
		return (
			<div className="aws-service-details-data-collected-table">
				<CloudServiceDataCollected
					logsData={serviceDetailsData?.dataCollected?.logs || []}
					metricsData={serviceDetailsData?.dataCollected?.metrics || []}
					metricsInfoTooltip={
						type === IntegrationType.GCP_SERVICES
							? GCP_METRICS_INFO_TOOLTIP
							: undefined
					}
				/>
			</div>
		);
	};

	return (
		<div className="aws-service-details-container">
			<Tabs
				orientation="horizontal"
				alignment="start"
				defaultValue="overview"
				items={[
					{
						children: renderOverview(),
						key: 'overview',
						label: 'Overview',
					},
					{
						children: renderDataCollected(),
						key: 'data-collected',
						label: 'Data Collected',
					},
				]}
				variant="secondary"
			/>
		</div>
	);
}

export default ServiceDetails;
