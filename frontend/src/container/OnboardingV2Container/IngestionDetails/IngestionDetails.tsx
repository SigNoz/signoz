import { useEffect, useState } from 'react';
import { useCopyToClipboard } from 'react-use';
import { Button } from '@signozhq/ui/button';
import { Skeleton } from '@signozhq/ui/skeleton';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Typography } from '@signozhq/ui/typography';
import logEvent from 'api/common/logEvent';
import { useGetIngestionKeys } from 'api/generated/services/gateway';
import { GatewaytypesIngestionKeyDTO } from 'api/generated/services/sigNoz.schemas';
import { DOCS_BASE_URL } from 'constants/app';
import { convertToApiError } from 'api/ErrorResponseHandlerForGeneratedAPIs';
import { useGetGlobalConfig } from 'api/generated/services/global';
import { useNotifications } from 'hooks/useNotifications';
import { ArrowUpRight, Copy, Info, Key, TriangleAlert } from '@signozhq/icons';
import { withBasePath } from 'utils/basePath';

import './IngestionDetails.styles.scss';

function maskKey(key: string, visibleStart = 4, visibleEnd = 4): string {
	if (!key) {
		return '';
	}

	// Ensure the key length is sufficient to be masked
	if (key.length <= visibleStart + visibleEnd) {
		return key; // Return the key as-is if it's too short to mask
	}

	const maskedSection = '*'.repeat(5);

	// Construct and return the masked key
	return key.slice(0, visibleStart) + maskedSection + key.slice(-visibleEnd);
}

const ONBOARDING_V3_ANALYTICS_EVENTS_MAP = {
	BASE: 'Onboarding V3',
	INGESTION_KEY_COPIED: 'Ingestion key copied',
	INGESTION_URL_COPIED: 'Ingestion URL copied',
	REGION_COPIED: 'Region copied',
};

export default function OnboardingIngestionDetails(): JSX.Element {
	const { notifications } = useNotifications();
	const [, handleCopyToClipboard] = useCopyToClipboard();

	const [firstIngestionKey, setFirstIngestionKey] =
		useState<GatewaytypesIngestionKeyDTO>({} as GatewaytypesIngestionKeyDTO);

	const {
		data: ingestionKeys,
		isLoading: isIngestionKeysLoading,
		error,
		isError,
	} = useGetIngestionKeys({
		page: 1,
		per_page: 10,
	});

	const {
		data: globalConfig,
		isLoading: isLoadingGlobalConfig,
		isError: isErrorGlobalConfig,
		error: globalConfigError,
	} = useGetGlobalConfig();

	const globalConfigApiError = convertToApiError(globalConfigError);

	const handleCopyKey = (text: string): void => {
		handleCopyToClipboard(text);
		notifications.success({
			message: 'Copied to clipboard',
		});
	};

	useEffect(() => {
		if (!ingestionKeys || isIngestionKeysLoading) {
			return;
		}

		if (ingestionKeys.data.keys && ingestionKeys.data.keys.length > 0) {
			setFirstIngestionKey(ingestionKeys.data.keys[0]);
		}
	}, [isIngestionKeysLoading, ingestionKeys]);

	return (
		<div className="configure-product-ingestion-section-content">
			{isError && (
				<div className="ingestion-endpoint-section-error-container">
					<div className="ingestion-endpoint-section-error-text error">
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="inherit"
							as="span"
							display="flex"
							gap={4}
							textOverflow="wrap"
						>
							<TriangleAlert size={14} /> {error.message || 'Something went wrong'}
						</Typography>
					</div>

					<div className="ingestion-setup-details-links">
						<Info size={14} />

						<span>
							Find your ingestion URL and learn more about sending data to SigNoz{' '}
							<a
								href={`${DOCS_BASE_URL}/docs/ingestion/signoz-cloud/overview/`}
								target="_blank"
								className="learn-more"
								rel="noreferrer"
							>
								here <ArrowUpRight size={14} />
							</a>
						</span>
					</div>
				</div>
			)}

			{(isIngestionKeysLoading || !isError) && (
				<>
					<div className="ingestion-key-details-section">
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="inherit"
							as="span"
							textOverflow="wrap"
						>
							You can use this key to send your telemetry data to SigNoz.
						</Typography>

						<div className="ingestion-key-details-section-key">
							{isIngestionKeysLoading || isLoadingGlobalConfig ? (
								<div className="skeleton-container">
									<Skeleton.Input active size="sm" width="100%" />
									<Skeleton.Input active size="sm" width="100%" />
									<Skeleton.Input active size="sm" width="100%" />
									<Skeleton.Input active size="sm" width="100%" />
								</div>
							) : (
								<div className="ingestion-key-region-details-section">
									{!isLoadingGlobalConfig && (
										<div className="ingestion-region-container">
											<Typography
												variant="paragraph"
												size="base"
												weight="regular"
												color="inherit"
												as="span"
												textOverflow="wrap"
											>
												Ingestion URL
											</Typography>

											{!isErrorGlobalConfig && (
												<div className="ingestion-region-value-copy">
													<Typography
														variant="paragraph"
														size="base"
														weight="regular"
														color="inherit"
														as="span"
														display="flex"
														gap={4}
														textOverflow="wrap"
													>
														{globalConfig?.data?.ingestion_url}

														<Copy
															size={14}
															className="copy-btn"
															onClick={(): void => {
																logEvent(
																	`${ONBOARDING_V3_ANALYTICS_EVENTS_MAP?.BASE}: ${ONBOARDING_V3_ANALYTICS_EVENTS_MAP?.INGESTION_URL_COPIED}`,
																	{},
																);

																const ingestionURL = globalConfig?.data?.ingestion_url;

																if (ingestionURL) {
																	handleCopyKey(ingestionURL);
																}
															}}
														/>
													</Typography>
												</div>
											)}

											{isErrorGlobalConfig && (
												<Tooltip
													title={
														<div className="ingestion-url-error-content">
															<Typography
																variant="paragraph"
																size="small"
																weight="medium"
																color="warning"
																as="span"
																textOverflow="wrap"
															>
																{globalConfigApiError?.getErrorCode()}
															</Typography>

															<Typography
																variant="paragraph"
																size="small"
																weight="regular"
																color="secondary"
																as="span"
																textOverflow="wrap"
															>
																{globalConfigApiError?.getErrorMessage()}
															</Typography>
														</div>
													}
													side="top"
													align="start"
												>
													<Button
														variant="ghost"
														color="secondary"
														size="sm"
														icon
														aria-label="Ingestion URL error"
													>
														<TriangleAlert size={14} />
													</Button>
												</Tooltip>
											)}
										</div>
									)}

									<div className="ingestion-key-container">
										<Typography
											variant="paragraph"
											size="base"
											weight="regular"
											color="inherit"
											as="span"
											display="flex"
											gap={4}
											textOverflow="wrap"
										>
											<Key size={14} /> Ingestion Key
										</Typography>

										<div className="ingestion-key-value-copy">
											<Typography
												variant="paragraph"
												size="base"
												weight="regular"
												color="inherit"
												as="span"
												display="flex"
												gap={4}
												textOverflow="wrap"
											>
												{maskKey(firstIngestionKey?.value || '')}

												<Copy
													size={14}
													className="copy-btn"
													onClick={(): void => {
														logEvent(
															`${ONBOARDING_V3_ANALYTICS_EVENTS_MAP?.BASE}: ${ONBOARDING_V3_ANALYTICS_EVENTS_MAP?.INGESTION_KEY_COPIED}`,
															{},
														);
														if (firstIngestionKey?.value) {
															handleCopyKey(firstIngestionKey.value);
														}
													}}
												/>
											</Typography>
										</div>
									</div>
								</div>
							)}
						</div>
					</div>

					<div className="ingestion-setup-details-links">
						<Info size={14} />

						<span>
							We support{' '}
							<a
								href={`${DOCS_BASE_URL}/docs/ingestion/signoz-cloud/keys/`}
								target="_blank"
								className="learn-more"
								rel="noreferrer"
							>
								multiple ingestions keys
							</a>
							. To create a new one,{' '}
							<a
								href={withBasePath('/settings/ingestion-settings')}
								target="_blank"
								className="learn-more"
								rel="noreferrer"
							>
								click here <ArrowUpRight size={14} />
							</a>
						</span>
					</div>
				</>
			)}
		</div>
	);
}
