import { useCallback, useMemo } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import cx from 'classnames';
import TooltipCard from 'lib/uPlotV2/components/Tooltip/components/TooltipCard/TooltipCard';
import TooltipItem from 'lib/uPlotV2/components/Tooltip/components/TooltipItem/TooltipItem';
import TooltipList from 'lib/uPlotV2/components/Tooltip/components/TooltipList/TooltipList';
import TooltipPinnedBadge from 'lib/uPlotV2/components/Tooltip/components/TooltipPinnedBadge/TooltipPinnedBadge';
import GroupedTooltipFooter from 'lib/visualization/panels/components/GroupedTooltipFooter';
import { formatRowLabel } from 'lib/uPlotV2/plugins/HeatmapPlugin/geometry';

import { formatPercentileBadge, formatPercentileName } from '../../percentiles';
import {
	buildDistributionTooltipItems,
	buildOtherMemberItems,
} from './distributionTooltipContent';
import { DistributionHitKind } from '../../types';
import { DistributionTooltipProps } from './types';

import Styles from './DistributionTooltip.module.scss';

/**
 * Over a bucket, laid out like the time-series tooltip: the hovered group above the
 * divider, every group below it, largest first. Over Other, the list is the groups
 * Other sums, as on Pie. Over a percentile line, the percentiles sharing it.
 */
export default function DistributionTooltip({
	id,
	hit,
	xAxis,
	labels,
	colors,
	counts,
	otherMembers,
	onOtherMemberClick,
	formatBound,
	isPinned,
	dismiss,
	renderTooltipFooter,
}: DistributionTooltipProps): JSX.Element | null {
	const hover = hit.kind === DistributionHitKind.Bucket ? hit.data : null;

	// Other is drawn last.
	const otherIndex = otherMembers.length > 0 ? labels.length - 1 : null;
	const isOtherHovered = otherIndex !== null && hover?.series === otherIndex;

	const content = useMemo(() => {
		if (!hover) {
			return null;
		}
		const { active, items } = buildDistributionTooltipItems({
			labels,
			colors,
			counts,
			bucket: hover.bucket,
			hoveredSeries: hover.series,
			formatLabel: (label, series) =>
				series === otherIndex ? `${label} (${otherMembers.length})` : label,
		});
		const total = items.reduce((sum, item) => sum + item.value, 0);
		if (!isOtherHovered) {
			return { active, items, total, members: [] };
		}
		const members = buildOtherMemberItems({
			members: otherMembers,
			bucket: hover.bucket,
		});
		return {
			active,
			items: members.map(({ item }) => item),
			total,
			members,
		};
	}, [hover, labels, colors, counts, otherIndex, otherMembers, isOtherHovered]);

	// The menu opens where the tooltip was, which closes first.
	const handleMemberClick = useCallback(
		(index: number, event: ReactMouseEvent): void => {
			const rect = (event.currentTarget as Element)
				.closest('[data-distribution-tooltip]')
				?.getBoundingClientRect();
			const member = content?.members[index];
			dismiss();
			if (member) {
				onOtherMemberClick?.(member.sourceIndex, {
					x: rect?.left ?? event.clientX,
					y: rect?.top ?? event.clientY,
				});
			}
		},
		[content, dismiss, onOtherMemberClick],
	);

	if (hit.kind === DistributionHitKind.Percentile) {
		return (
			<TooltipCard
				title={formatPercentileBadge(hit.data.members)}
				color="currentColor"
				rows={hit.data.members.map((percentile) => {
					const name = formatPercentileName(percentile.percentile);
					return {
						key: name,
						label: name,
						value: `${percentile.isOverflow ? '>' : '≈'} ${formatBound(percentile.value)}`,
					};
				})}
				isPinned={isPinned}
				// The footer's click hint describes bars; a percentile line click does nothing yet.
				footer={isPinned ? renderTooltipFooter?.({ isPinned, dismiss }) : undefined}
				testId="distribution-percentile-tooltip"
			/>
		);
	}

	if (!hover || !content) {
		return null;
	}

	const canPickMember = isOtherHovered && isPinned && !!onOtherMemberClick;
	// As in the shared tooltip, a lone row that is the active one collapses into it.
	const shouldShowList =
		content.items.length > 1 ||
		(content.items.length === 1 && content.active === null);

	return (
		<div
			className={cx(Styles.container, { [Styles.pinned]: isPinned })}
			data-pinned={isPinned}
			data-distribution-tooltip
			data-testid="distribution-tooltip"
		>
			<div className={Styles.title}>
				<span
					className={Styles.titleBucket}
					data-testid="distribution-tooltip-range"
				>
					{formatRowLabel(xAxis.rows[hover.bucket], formatBound)}
				</span>
				<span className={Styles.titleSeparator} />
				<span
					className={Styles.titleCount}
					data-testid="distribution-tooltip-total"
				>
					{content.total.toLocaleString()}
				</span>
				{isPinned && <TooltipPinnedBadge />}
			</div>

			{content.active && (
				<div className={Styles.activeItem}>
					<TooltipItem
						item={content.active}
						isItemActive
						containerTestId="distribution-tooltip-active"
					/>
				</div>
			)}

			{shouldShowList && content.active && <span className={Styles.divider} />}

			{shouldShowList && (
				<TooltipList
					id={id}
					content={content.items}
					onItemClick={canPickMember ? handleMemberClick : undefined}
				/>
			)}

			{isOtherHovered ? (
				<GroupedTooltipFooter
					isGroup
					isPinned={isPinned}
					canDrilldown={!!onOtherMemberClick}
					onUnpin={dismiss}
				/>
			) : (
				renderTooltipFooter?.({ isPinned, dismiss })
			)}
		</div>
	);
}
