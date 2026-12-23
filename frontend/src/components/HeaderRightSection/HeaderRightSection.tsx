import { useCallback } from 'react';
import { useAppLocation } from 'lib/router/useAppLocation';
import { Dot, Globe, Inbox, SquarePen } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Tooltip } from '@signozhq/ui/tooltip';
import Noz from 'components/Noz/Noz';
import { NOZ_TOOLTIP_TITLE } from 'components/Noz/Noz.constants';
import { Popover, usePopoverHandle } from '@signozhq/ui/popover';
import logEvent from 'api/common/logEvent';
import { AIAssistantEvents } from 'container/AIAssistant/events';
import { normalizePage } from 'container/AIAssistant/hooks/useAIAssistantAnalyticsContext';
import {
	openAIAssistant,
	useAIAssistantStore,
} from 'container/AIAssistant/store/useAIAssistantStore';
import { selectPendingUserInputStreamCount } from 'container/AIAssistant/store/pendingInputSelectors';
import { useGetTenantLicense } from 'hooks/useGetTenantLicense';
import { useIsAIAssistantEnabled } from 'hooks/useIsAIAssistantEnabled';

import AnnouncementsModal from './AnnouncementsModal';
import FeedbackModal from './FeedbackModal';
import ShareURLModal, { type ShareURLExtraOption } from './ShareURLModal';

import './HeaderRightSection.styles.scss';
import { Typography } from '@signozhq/ui/typography';

interface HeaderRightSectionProps {
	enableAnnouncements: boolean;
	enableShare: boolean;
	enableFeedback: boolean;
	/** Optional page-specific toggle for the share dialog (e.g. "Include variables"). */
	shareModalExtraOption?: ShareURLExtraOption;
}

function HeaderRightSection({
	enableAnnouncements,
	enableShare,
	enableFeedback,
	shareModalExtraOption,
}: HeaderRightSectionProps): JSX.Element | null {
	const location = useAppLocation();

	const feedbackPopover = usePopoverHandle();

	const { isCloudUser, isEnterpriseSelfHostedUser } = useGetTenantLicense();
	const isAIAssistantEnabled = useIsAIAssistantEnabled();

	const handleOpenFeedbackModal = useCallback((): void => {
		logEvent('Feedback: Clicked', {
			page: location.pathname,
		});
	}, [location.pathname]);

	const handleOpenAIAssistant = useCallback((): void => {
		void logEvent(AIAssistantEvents.Opened, {
			source: 'header',
			currentPage: normalizePage(location.pathname),
		});
		openAIAssistant();
	}, [location.pathname]);

	const handleOpenShareURLModal = useCallback((): void => {
		logEvent('Share: Clicked', {
			page: location.pathname,
		});
	}, [location.pathname]);

	const handleCloseFeedbackModal = (): void => {
		feedbackPopover.close();
	};

	const isLicenseEnabled = isEnterpriseSelfHostedUser || isCloudUser;
	const isDrawerOpen = useAIAssistantStore((s) => s.isDrawerOpen);
	const isModalOpen = useAIAssistantStore((s) => s.isModalOpen);
	const pendingUserInputCount: number = useAIAssistantStore(
		selectPendingUserInputStreamCount,
	);
	const showHeaderPendingBadge =
		pendingUserInputCount > 0 && !isDrawerOpen && !isModalOpen;

	return (
		<div className="header-right-section-container">
			{isAIAssistantEnabled && !isDrawerOpen && (
				<div className="header-ai-assistant-btn-container">
					{showHeaderPendingBadge ? (
						<span className="header-ai-assistant-btn__badge" aria-hidden>
							<span className="header-ai-assistant-btn__pulse-dot">
								<Dot size={36} />
							</span>
						</span>
					) : null}

					<span className="noz-wave">
						<Tooltip title={NOZ_TOOLTIP_TITLE}>
							<Button
								size="md"
								variant="ghost"
								color="secondary"
								onClick={handleOpenAIAssistant}
								aria-label={
									showHeaderPendingBadge
										? pendingUserInputCount === 1
											? 'Open Noz, 1 action needs your response'
											: `Open Noz, ${pendingUserInputCount} actions need your response`
										: 'Open Noz'
								}
								prefix={<Noz size={20} />}
							>
								<Typography
									variant="paragraph"
									size="base"
									weight="regular"
									color="inherit"
									as="span"
									textOverflow="wrap"
								>
									Noz
								</Typography>
							</Button>
						</Tooltip>
					</span>
				</div>
			)}

			{enableFeedback && isLicenseEnabled && (
				<Popover
					handle={feedbackPopover}
					side="bottom"
					align="end"
					width={460}
					maxWidth={460}
					nativeButton
					trigger={
						<Button
							color="primary"
							variant="link"
							size="md"
							icon
							aria-label="Feedback"
							onClick={handleOpenFeedbackModal}
						>
							<SquarePen size={14} />
						</Button>
					}
				>
					<FeedbackModal onClose={handleCloseFeedbackModal} />
				</Popover>
			)}

			{enableAnnouncements && (
				<Popover
					side="bottom"
					align="end"
					width={460}
					maxWidth={460}
					nativeButton
					trigger={
						<Button
							color="primary"
							variant="link"
							size="md"
							icon
							aria-label="Announcements"
							onClick={(): void => {
								logEvent('Announcements: Clicked', {
									page: location.pathname,
								});
							}}
						>
							<Inbox size={14} />
						</Button>
					}
				>
					<AnnouncementsModal />
				</Popover>
			)}

			{enableShare && (
				<Popover
					side="bottom"
					align="end"
					width={460}
					maxWidth={460}
					nativeButton
					trigger={
						<Button
							color="primary"
							variant="link"
							size="md"
							icon
							aria-label="Share"
							onClick={handleOpenShareURLModal}
						>
							<Globe size={14} />
						</Button>
					}
				>
					<ShareURLModal extraOption={shareModalExtraOption} />
				</Popover>
			)}
		</div>
	);
}

export default HeaderRightSection;
