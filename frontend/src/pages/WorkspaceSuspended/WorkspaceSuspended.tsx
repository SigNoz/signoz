import { useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation } from '@tanstack/react-query';
import { Button, Modal, Skeleton } from 'antd';
import Space from 'periscope/components/Space/Space';
import Col from 'periscope/components/Col/Col';
import Row from 'periscope/components/Row/Row';
import Flex from 'periscope/components/Flex/Flex';
import { Typography } from '@signozhq/ui/typography';
import { updateSubscription } from 'api/generated/services/subscriptions';
import { SubscriptiontypesPostableSubscriptionDTO } from 'api/generated/services/sigNoz.schemas';
import RefreshPaymentStatus from 'components/RefreshPaymentStatus/RefreshPaymentStatus';
import ROUTES from 'constants/routes';
import { useNotifications } from 'hooks/useNotifications';
import AuthZTooltip from 'lib/authz/components/AuthZTooltip/AuthZTooltip';
import { SubscriptionManagePermissions } from 'lib/authz/hooks/useAuthZ/permissions/subscription.permissions';
import { navigate } from 'lib/router/navigation';
import { useAppContext } from 'providers/App/App';
import APIError from 'types/api/error';
import { LicensePlatform, LicenseState } from 'types/api/licensesV3/getActive';
import { getBaseUrl } from 'utils/basePath';

import featureGraphicCorrelationUrl from '@/assets/Images/feature-graphic-correlation.svg';

import './WorkspaceSuspended.styles.scss';

function WorkspaceSuspended(): JSX.Element {
	const { notifications } = useNotifications();
	const { activeLicense, isFetchingActiveLicense } = useAppContext();

	const { t } = useTranslation(['failedPayment']);

	const { mutate: manageCreditCard, isPending: isLoading } = useMutation({
		mutationFn: (payload: SubscriptiontypesPostableSubscriptionDTO) =>
			updateSubscription(payload),
		onSuccess: (data) => {
			if (data.data?.redirectURL) {
				const newTab = document.createElement('a');
				newTab.href = data.data.redirectURL;
				newTab.target = '_blank';
				newTab.rel = 'noopener noreferrer';
				newTab.click();
			}
		},
		onError: (error: APIError) =>
			notifications.error({
				message: error.getErrorCode(),
				description: error.getErrorMessage(),
			}),
	});

	const handleUpdateCreditCard = useCallback(async () => {
		manageCreditCard({
			url: getBaseUrl(),
		});
	}, [manageCreditCard]);

	useEffect(() => {
		if (!isFetchingActiveLicense) {
			const shouldSuspendWorkspace =
				activeLicense?.state === LicenseState.DEFAULTED;

			if (
				!shouldSuspendWorkspace ||
				activeLicense?.platform === LicensePlatform.SELF_HOSTED
			) {
				navigate(ROUTES.HOME);
			}
		}
	}, [isFetchingActiveLicense, activeLicense]);
	return (
		<div>
			<Modal
				rootClassName="workspace-suspended__modal"
				title={
					<div className="workspace-suspended__modal__header">
						<span className="workspace-suspended__modal__title">
							{t('workspaceSuspended')}
						</span>
						<span className="workspace-suspended__modal__header__actions">
							<Typography
								variant="paragraph"
								size="base"
								weight="regular"
								color="secondary"
								as="span"
								textOverflow="wrap"
							>
								Got Questions?
							</Typography>
							<Button
								type="default"
								shape="round"
								size="middle"
								href="mailto:cloud-support@signoz.io"
								role="button"
							>
								Contact Us
							</Button>
						</span>
					</div>
				}
				open
				closable={false}
				footer={null}
				width="65%"
			>
				<div className="workspace-suspended__container">
					{isFetchingActiveLicense || !activeLicense ? (
						<Skeleton />
					) : (
						<>
							<Row justify="center" align="middle">
								<Col>
									<Space direction="vertical" align="center">
										<Typography
											variant="label"
											size="large"
											weight="bold"
											color="inherit"
											as="h2"
											marginY={4}
											textOverflow="wrap"
										>
											<div className="workspace-suspended__title">{t('actionHeader')}</div>
										</Typography>
										<Typography
											variant="paragraph"
											size="medium"
											weight="regular"
											color="secondary"
											as="span"
											display="inline-block"
											align="center"
											textOverflow="wrap"
										>
											{t('actionDescription')}
										</Typography>
									</Space>
								</Col>
							</Row>
							<Row
								justify="center"
								align="middle"
								className="workspace-suspended__modal__cta"
								gutter={[8, 8]}
							>
								<Flex gap={8} justify="center" align="center">
									<AuthZTooltip
										checks={SubscriptionManagePermissions}
										withPortal={false}
									>
										<Button
											type="primary"
											shape="round"
											size="middle"
											loading={isLoading}
											onClick={handleUpdateCreditCard}
										>
											{t('continueMyJourney')}
										</Button>
									</AuthZTooltip>
									<RefreshPaymentStatus withPortal={false} />
								</Flex>
							</Row>
							<div className="workspace-suspended__creative">
								<img src={featureGraphicCorrelationUrl} alt="correlation-graphic" />
							</div>
						</>
					)}
				</div>
			</Modal>
		</div>
	);
}

export default WorkspaceSuspended;
