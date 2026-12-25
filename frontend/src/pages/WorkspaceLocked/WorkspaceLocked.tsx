/* eslint-disable react/no-unescaped-entities */
import React, { useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@signozhq/ui/button';
import { Collapse } from '@signozhq/ui/collapse';
import { Skeleton } from '@signozhq/ui/skeleton';
import { Tabs, type TabsItemProps } from '@signozhq/ui/tabs';
import List from 'periscope/components/List/List';
import Space from 'periscope/components/Space/Space';
import Col from 'periscope/components/Col/Col';
import Row from 'periscope/components/Row/Row';
import Flex from 'periscope/components/Flex/Flex';
import { Typography } from '@signozhq/ui/typography';
import logEvent from 'api/common/logEvent';
import { createSubscription } from 'api/generated/services/subscriptions';
import { SubscriptiontypesPostableSubscriptionDTO } from 'api/generated/services/sigNoz.schemas';
import RefreshPaymentStatus from 'components/RefreshPaymentStatus/RefreshPaymentStatus';
import BlockingScreen from 'components/BlockingScreen/BlockingScreen';
import ROUTES from 'constants/routes';
import { useNotifications } from 'hooks/useNotifications';
import { useSafeNavigate } from 'hooks/useSafeNavigate';
import AuthZTooltip from 'lib/authz/components/AuthZTooltip/AuthZTooltip';
import { SubscriptionCreatePermission } from 'lib/authz/hooks/useAuthZ/permissions/subscription.permissions';
import { navigate } from 'lib/router/navigation';
import { CircleArrowRight } from '@signozhq/icons';
import { useAppContext } from 'providers/App/App';
import APIError from 'types/api/error';
import { LicensePlatform } from 'types/api/licensesV3/getActive';
import { isModifierKeyPressed } from 'utils/app';
import { getBaseUrl } from 'utils/basePath';
import { getFormattedDate } from 'utils/timeUtils';

import CustomerStoryCard from './CustomerStoryCard';
import InfoBlocks from './InfoBlocks';
import {
	customerStoriesData,
	enterpriseGradeValuesData,
	faqData,
	infoData,
} from './workspaceLocked.data';

import './WorkspaceLocked.styles.scss';

export default function WorkspaceBlocked(): JSX.Element {
	const { isFetchingActiveLicense, trialInfo, activeLicense } = useAppContext();
	const { notifications } = useNotifications();
	const { safeNavigate } = useSafeNavigate();

	const { t } = useTranslation(['workspaceLocked']);

	useEffect((): void => {
		void logEvent('Workspace Blocked: Screen Viewed', {});
	}, []);

	const handleContactUsClick = (): void => {
		void logEvent('Workspace Blocked: Contact Us Clicked', {});
	};

	const handleTabClick = (key: string): void => {
		void logEvent('Workspace Blocked: Screen Tabs Clicked', { tabKey: key });
	};

	const handleCollapseChange = (keys: string[]): void => {
		const lastKey = keys.slice(-1)[0];
		void logEvent('Workspace Blocked: Screen Tab FAQ Item Clicked', {
			panelKey: lastKey,
		});
	};

	useEffect(() => {
		if (!isFetchingActiveLicense) {
			const shouldBlockWorkspace = trialInfo?.workSpaceBlock;

			if (
				!shouldBlockWorkspace ||
				activeLicense?.platform === LicensePlatform.SELF_HOSTED
			) {
				navigate(ROUTES.HOME);
			}
		}
	}, [
		isFetchingActiveLicense,
		trialInfo?.workSpaceBlock,
		activeLicense?.platform,
	]);

	const { mutate: updateCreditCard, isPending: isLoading } = useMutation({
		mutationFn: (payload: SubscriptiontypesPostableSubscriptionDTO) =>
			createSubscription(payload),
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
		void logEvent('Workspace Blocked: User Clicked Update Credit Card', {});

		updateCreditCard({
			url: getBaseUrl(),
		});
	}, [updateCreditCard]);

	const handleExtendTrial = (): void => {
		void logEvent('Workspace Blocked: User Clicked Extend Trial', {});

		notifications.info({
			message: t('extendTrial'),
			duration: 0,
			description: (
				<Typography
					variant="paragraph"
					size="base"
					weight="regular"
					color="inherit"
					as="span"
					textOverflow="wrap"
				>
					{t('extendTrialMsgPart1')}{' '}
					<a href="mailto:cloud-support@signoz.io">cloud-support@signoz.io</a>{' '}
					{t('extendTrialMsgPart2')}
				</Typography>
			),
		});
	};

	const handleViewBilling = (e?: React.MouseEvent): void => {
		void logEvent('Workspace Blocked: User Clicked View Billing', {});

		safeNavigate(ROUTES.BILLING, { newTab: !!e && isModifierKeyPressed(e) });
	};

	const renderCustomerStories = (
		filterCondition: (index: number) => boolean,
	): JSX.Element[] =>
		customerStoriesData
			.filter((_, index) => filterCondition(index))
			.map((story) => (
				<CustomerStoryCard
					avatar={story.avatar}
					personName={story.personName}
					role={story.role}
					message={story.message}
					link={story.link}
					key={story.key}
				/>
			));

	const tabItems: TabsItemProps[] = [
		{
			key: 'whyChooseSignoz',
			label: t('whyChooseSignoz'),
			children: (
				<Row align="middle" justify="center">
					<Col span={12}>
						<Row gutter={[24, 48]}>
							<Col span={24}>
								<InfoBlocks items={infoData} />
							</Col>
							<Col span={24}>
								<Space size="large" direction="vertical">
									<Flex vertical>
										<Typography
											variant="label"
											size="large"
											weight="bold"
											color="inherit"
											as="h3"
											marginY={4}
											textOverflow="wrap"
										>
											{t('enterpriseGradeObservability')}
										</Typography>
										<Typography
											variant="paragraph"
											size="base"
											weight="regular"
											color="inherit"
											as="span"
											textOverflow="wrap"
										>
											{t('observabilityDescription')}
										</Typography>
									</Flex>
									<List
										className="workspace-locked__list"
										itemLayout="horizontal"
										dataSource={enterpriseGradeValuesData}
										renderItem={(item, index): React.ReactNode => (
											<List.Item key={index} className="workspace-locked__list-item">
												<List.Item.Meta
													className="workspace-locked__list-meta"
													avatar={<CircleArrowRight />}
													title={item.title}
												/>
											</List.Item>
										)}
									/>
								</Space>
							</Col>
							<Col span={24}>
								<AuthZTooltip
									checks={[SubscriptionCreatePermission]}
									withPortal={false}
								>
									<Button
										variant="solid"
										color="primary"
										size="md"
										loading={isLoading}
										onClick={handleUpdateCreditCard}
									>
										{t('continueToUpgrade')}
									</Button>
								</AuthZTooltip>
							</Col>
						</Row>
					</Col>
				</Row>
			),
		},
		{
			key: 'youAreInGoodCompany',
			label: t('youAreInGoodCompany'),
			children: (
				<Row gutter={[24, 16]} justify="center">
					{/* #FIXME: please suggest if there is any better way to loop in different columns to get the masonry layout */}
					<Col
						span={10}
						className="workspace-locked__customer-stories__left-container"
					>
						{renderCustomerStories((index) => index % 2 === 0)}
					</Col>
					<Col
						span={10}
						className="workspace-locked__customer-stories__right-container"
					>
						{renderCustomerStories((index) => index % 2 !== 0)}
					</Col>
					<Col span={24}>
						<Flex justify="center">
							<AuthZTooltip checks={[SubscriptionCreatePermission]} withPortal={false}>
								<Button
									variant="solid"
									color="primary"
									size="md"
									loading={isLoading}
									onClick={handleUpdateCreditCard}
								>
									{t('continueToUpgrade')}
								</Button>
							</AuthZTooltip>
						</Flex>
					</Col>
				</Row>
			),
		},
		// #TODO: comming soon
		// {
		// 	key: '3',
		// 	label: 'Our Pricing',
		// 	children: 'Our Pricing',
		// },
		{
			key: 'faqs',
			label: t('faqs'),
			children: (
				<Row align="middle" justify="center">
					<Col span={12}>
						<Space
							size="large"
							direction="vertical"
							className="workspace-locked__faq-container"
						>
							<Collapse.Group
								variant="outlined"
								size="sm"
								items={faqData.map((faq) => ({
									value: faq.key,
									title: faq.label,
									children: faq.children,
								}))}
								defaultValue={['signoz-cloud-vs-community']}
								onChange={handleCollapseChange}
							/>
							<AuthZTooltip checks={[SubscriptionCreatePermission]} withPortal={false}>
								<Button
									variant="solid"
									color="primary"
									size="md"
									loading={isLoading}
									onClick={handleUpdateCreditCard}
								>
									{t('continueToUpgrade')}
								</Button>
							</AuthZTooltip>
						</Space>
					</Col>
				</Row>
			),
		},
	];

	return (
		<BlockingScreen labelledBy="workspace-locked-title" testId="workspace-locked">
			<div className="workspace-locked__modal__header">
				<span
					className="workspace-locked__modal__title"
					id="workspace-locked-title"
				>
					{t('trialPlanExpired')}
				</span>
				<span className="workspace-locked__modal__header__actions">
					<Flex gap={8} justify="center" align="center">
						<Button
							variant="link"
							color="secondary"
							size="md"
							onClick={(e): void => handleViewBilling(e)}
						>
							View Billing
						</Button>

						<RefreshPaymentStatus withPortal={false} />
					</Flex>

					<a
						className="workspace-locked__contact"
						href="mailto:cloud-support@signoz.io"
						role="button"
						onClick={handleContactUsClick}
					>
						Contact Us
					</a>
				</span>
			</div>

			<div className="workspace-locked__container">
				{isFetchingActiveLicense || !trialInfo ? (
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
										<div className="workspace-locked__title">Upgrade to Continue</div>
									</Typography>
									<span className="workspace-locked__details">
										<Typography
											variant="paragraph"
											size="medium"
											weight="regular"
											color="inherit"
											as="span"
											display="inline-block"
											align="center"
											textOverflow="wrap"
										>
											{t('upgradeNow')}
											<br />
											{t('yourDataIsSafe')}{' '}
											<span className="workspace-locked__details__highlight">
												{getFormattedDate(trialInfo?.gracePeriodEnd || Date.now())}
											</span>{' '}
											{t('actNow')}
										</Typography>
									</span>
								</Space>
							</Col>
						</Row>
						<Flex gap={8} vertical justify="center" align="center">
							<Row
								justify="center"
								align="middle"
								className="workspace-locked__modal__cta"
								gutter={[8, 8]}
							>
								<Col>
									<AuthZTooltip
										checks={[SubscriptionCreatePermission]}
										withPortal={false}
									>
										<Button
											variant="solid"
											color="primary"
											size="md"
											loading={isLoading}
											onClick={handleUpdateCreditCard}
										>
											Continue my Journey
										</Button>
									</AuthZTooltip>
								</Col>
								<Col>
									<Button
										variant="outlined"
										color="secondary"
										size="md"
										onClick={handleExtendTrial}
									>
										{t('needMoreTime')}
									</Button>
								</Col>
							</Row>
						</Flex>

						<div className="workspace-locked__tabs">
							<Tabs
								variant="primary"
								orientation="horizontal"
								alignment="center"
								items={tabItems}
								defaultValue="youAreInGoodCompany"
								onChange={handleTabClick}
							/>
						</div>
					</>
				)}
			</div>
		</BlockingScreen>
	);
}
