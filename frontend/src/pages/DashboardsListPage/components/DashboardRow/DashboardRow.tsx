import { useState } from 'react';
import { Badge } from '@signozhq/ui/badge';
import { Button } from '@signozhq/ui/button';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Typography } from '@signozhq/ui/typography';
import { CalendarClock, LockKeyhole, Pin, PinOff } from '@signozhq/icons';
import cx from 'classnames';
import logEvent from 'api/common/logEvent';
import { buildRoutePath } from 'lib/router/buildRoutePath';
import { resolveDashboardImage } from 'pages/DashboardPage/DashboardContainer/dashboardIcons';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import ROUTES from 'constants/routes';
import { useHoverIntent } from 'hooks/useHoverIntent';
import { useSafeNavigate } from 'hooks/useSafeNavigate';
import { DashboardListEvents } from 'pages/DashboardsListPage/constants/events';
import { useTimezone } from 'providers/Timezone';
import { isModifierKeyPressed } from 'utils/app';

import { usePinDashboard } from '../../hooks/usePinDashboard';
import { usePrefetchDashboard } from '../../hooks/usePrefetchDashboard';
import { useDashboardViewsStore } from '../../store/useDashboardViewsStore';
import type { DashboardListItem } from '../../utils/helpers';
import { lastUpdatedLabel, tagsToStrings } from '../../utils/helpers';
import DeferredActionsPopover from '../ActionsPopover/DeferredActionsPopover';
import DashboardRowTags from './DashboardRowTags/DashboardRowTags';
import LegacyDashboardDialog from '../LegacyDashboardDialog/LegacyDashboardDialog';

import styles from './DashboardRow.module.scss';

interface Props {
	dashboard: DashboardListItem;
	index: number;
	showUpdatedAt: boolean;
	showUpdatedBy: boolean;
}

function DashboardRow({
	dashboard,
	index,
	showUpdatedAt,
	showUpdatedBy,
}: Props): JSX.Element {
	const { safeNavigate } = useSafeNavigate();
	const { formatTimezoneAdjustedTimestamp } = useTimezone();

	const markViewed = useDashboardViewsStore((s) => s.markViewed);
	const { togglePin, isUpdating } = usePinDashboard();

	const prefetchDashboard = usePrefetchDashboard();
	const { onHoverStart, onHoverEnd } = useHoverIntent(() => {
		if (!isLegacy) {
			void prefetchDashboard(id);
		}
	});

	const [isLegacyDialogOpen, setIsLegacyDialogOpen] = useState(false);

	// A legacy dashboard is stored in the pre-v2 shape and has no v2 spec, so it
	// can't be opened in the new experience — clicking it explains this instead.
	const isLegacy = !!dashboard.legacy;
	const isPinned = !!dashboard.pinned;
	const id = dashboard.id;
	const name = dashboard.spec?.display?.name ?? '';
	const image = resolveDashboardImage(dashboard.image);
	const createdBy = dashboard.createdBy ?? '';
	const updatedBy = dashboard.updatedBy ?? '';
	const createdAt = dashboard.createdAt ?? '';
	const updatedAt = dashboard.updatedAt ?? '';
	const isLocked = !!dashboard.locked;
	const tags = tagsToStrings(dashboard.tags);

	const link = buildRoutePath(ROUTES.DASHBOARD, { dashboardId: id });
	const formattedCreatedAt = formatTimezoneAdjustedTimestamp(
		createdAt,
		DATE_TIME_FORMATS.DASH_DATETIME_UTC,
	);

	const onClickHandler = (event: React.MouseEvent): void => {
		// Clicks inside portaled overlays (the actions menu, edit modals) bubble here
		// through React's tree even though they render outside the row in the DOM.
		// Only navigate when the click actually landed inside the row.
		if (!event.currentTarget.contains(event.target as Node)) {
			return;
		}
		event.stopPropagation();
		if (isLegacy) {
			setIsLegacyDialogOpen(true);
			void logEvent('Dashboard List: Clicked on legacy dashboard', {
				dashboardId: id,
				dashboardName: name,
			});
			return;
		}
		markViewed(id);
		safeNavigate(link, { newTab: isModifierKeyPressed(event) });
		void logEvent('Dashboard List: Clicked on dashboard', {
			dashboardId: id,
			dashboardName: name,
		});
	};

	const onTogglePin = (event: React.MouseEvent<HTMLElement>): void => {
		event.stopPropagation();
		if (isLegacy) {
			return;
		}
		togglePin(id, isPinned);
		void logEvent(DashboardListEvents.DashboardPinned, {
			pinned: !isPinned,
			dashboardId: id,
		});
	};

	const pinLabel = isPinned ? 'Unpin dashboard' : 'Pin dashboard';
	const legacyPinTooltip =
		"This dashboard isn't available in the new experience, so it can't be pinned";

	// Only long titles are truncated, so only they need the full-name tooltip.
	const titleLink = (
		<div className={styles.titleLink} onClick={onClickHandler}>
			<img src={image} alt="dashboard-image" className={styles.icon} />
			<Typography
				variant="paragraph"
				size="base"
				weight="medium"
				color="main"
				as="span"
				display="inline-block"
				textOverflow="ellipsis"
				maxLines={3}
				data-testid={`dashboard-title-${index}`}
			>
				{name}
			</Typography>
		</div>
	);

	return (
		<>
			<div
				className={styles.row}
				onClick={onClickHandler}
				onPointerEnter={onHoverStart}
				onPointerLeave={onHoverEnd}
			>
				<div className={styles.titleWithAction}>
					<div className={styles.titleBlock}>
						<Tooltip title={name.length > 50 ? name : undefined} side="bottom">
							{titleLink}
						</Tooltip>
						{isLegacy && (
							<Badge
								color="warning"
								variant="outlined"
								testId={`dashboard-legacy-${index}`}
								textTransform="none"
							>
								Legacy
							</Badge>
						)}
					</div>

					<DashboardRowTags tags={tags} />

					{isLocked && (
						<Tooltip title="This dashboard is locked" side="top">
							<span
								className={styles.lockIcon}
								data-testid={`dashboard-lock-${index}`}
							>
								<LockKeyhole size={14} />
							</span>
						</Tooltip>
					)}

					<span
						className={cx(styles.pinButton, {
							[styles.pinButtonOn]: isPinned && !isLegacy,
						})}
					>
						<Tooltip title={isLegacy ? undefined : pinLabel} side="top">
							<Button
								disabledTooltip={legacyPinTooltip}
								type="button"
								variant="ghost"
								color="secondary"
								size="sm"
								icon
								aria-label={pinLabel}
								testId={`dashboard-pin-${index}`}
								disabled={isLegacy}
								loading={isUpdating}
								onClick={onTogglePin}
							>
								{isPinned ? (
									<>
										<Pin size={14} className={styles.pinnedIcon} />
										<PinOff size={14} className={styles.unpinIcon} />
									</>
								) : (
									<Pin size={14} />
								)}
							</Button>
						</Tooltip>
					</span>

					<DeferredActionsPopover
						link={link}
						dashboardId={id}
						dashboardName={name}
						source={dashboard.source}
						isLocked={isLocked}
						tags={tags}
						onView={onClickHandler}
						isLegacy={isLegacy}
					/>
				</div>
				<div className={styles.details}>
					<div className={styles.createdAt}>
						<CalendarClock size={14} />
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="inherit"
							as="span"
							textOverflow="wrap"
						>
							{formattedCreatedAt}
						</Typography>
					</div>

					{createdBy && (
						<div className={styles.createdBy}>
							<div className={styles.avatar}>
								<Typography
									variant="paragraph"
									size="small"
									weight="regular"
									color="secondary"
									as="span"
									textOverflow="wrap"
								>
									{createdBy.substring(0, 1).toUpperCase()}
								</Typography>
							</div>
							<Typography
								variant="paragraph"
								size="small"
								weight="regular"
								color="secondary"
								as="span"
								textOverflow="wrap"
							>
								{createdBy}
							</Typography>
						</div>
					)}

					{showUpdatedAt && (
						<div className={styles.createdAt}>
							<CalendarClock size={14} />
							<Typography
								variant="paragraph"
								size="base"
								weight="regular"
								color="inherit"
								as="span"
								textOverflow="wrap"
							>
								{lastUpdatedLabel(updatedAt)}
							</Typography>
						</div>
					)}

					{updatedBy && showUpdatedBy && (
						<div className={styles.updatedBy}>
							<Typography
								variant="paragraph"
								size="small"
								weight="regular"
								color="secondary"
								as="span"
								textOverflow="wrap"
							>
								Last Updated By -
							</Typography>
							<div className={styles.avatar}>
								<Typography
									variant="paragraph"
									size="small"
									weight="regular"
									color="secondary"
									as="span"
									textOverflow="wrap"
								>
									{updatedBy.substring(0, 1).toUpperCase()}
								</Typography>
							</div>
							<Typography
								variant="paragraph"
								size="small"
								weight="regular"
								color="secondary"
								as="span"
								textOverflow="wrap"
							>
								{updatedBy}
							</Typography>
						</div>
					)}
				</div>
			</div>
			{isLegacy && (
				<LegacyDashboardDialog
					open={isLegacyDialogOpen}
					dashboardId={id}
					dashboardName={name}
					onClose={(): void => setIsLegacyDialogOpen(false)}
				/>
			)}
		</>
	);
}

export default DashboardRow;
