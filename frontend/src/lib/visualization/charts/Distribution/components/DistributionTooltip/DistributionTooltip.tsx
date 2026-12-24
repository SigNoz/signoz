import { useCallback, useMemo } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { isHit } from 'lib/uPlotV2/interaction/isHit';
import { formatRowLabel } from 'lib/uPlotV2/plugins/HeatmapPlugin/geometry';
import ChartTooltip from 'lib/visualization/tooltip/ChartTooltip';
import { groupedHint } from 'lib/visualization/tooltip/groupedHint';
import { SEARCH_GROUPS_PLACEHOLDER } from 'lib/visualization/tooltip/hints';
import type { TooltipModel, TooltipRow } from 'lib/visualization/tooltip/types';

import {
	type DistributionBarHit,
	DistributionHitKind,
	type DistributionPercentileHit,
} from '../../types';
import {
	buildDistributionTooltipRows,
	buildOtherMemberRows,
	buildPercentileTooltip,
} from './distributionTooltipContent';
import { DistributionTooltipProps } from './types';

/**
 * Laid out like the time-series tooltip: the hovered group above the divider, every
 * group below it, largest first. Over Other, the list is the groups Other sums, as
 * on Pie.
 */
export default function DistributionTooltip({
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
	canPin,
	hint,
	actions,
}: DistributionTooltipProps): JSX.Element | null {
	const hover = isHit<DistributionBarHit>(hit, DistributionHitKind.Bar)
		? hit.data
		: null;

	// Other is drawn last.
	const otherIndex = otherMembers.length > 0 ? labels.length - 1 : null;
	const isOtherHovered = otherIndex !== null && hover?.series === otherIndex;
	const canPickMember = isOtherHovered && isPinned && !!onOtherMemberClick;

	const model = useMemo((): TooltipModel<number> | null => {
		if (isHit<DistributionPercentileHit>(hit, DistributionHitKind.Percentile)) {
			return buildPercentileTooltip(hit.data.members, formatBound);
		}
		if (!hover) {
			return null;
		}
		const { active, rows, total } = buildDistributionTooltipRows({
			labels,
			colors,
			counts,
			bucket: hover.bucket,
			hoveredSeries: hover.series,
			formatLabel: (label, series) =>
				series === otherIndex ? `${label} (${otherMembers.length})` : label,
		});
		const listed = isOtherHovered
			? buildOtherMemberRows({ members: otherMembers, bucket: hover.bucket })
			: rows;
		// As in the shared tooltip, a lone row that is the active one collapses into it.
		const showList =
			listed.length > 1 || (listed.length === 1 && active === null);
		let footerHint = isPinned ? undefined : hint;
		if (isOtherHovered) {
			footerHint = groupedHint(isPinned, !!onOtherMemberClick);
		}
		return {
			summary: {
				label: formatRowLabel(xAxis.rows[hover.bucket], formatBound),
				value: total.toLocaleString(),
			},
			active,
			sections: showList ? [{ id: 'groups', rows: listed }] : [],
			footer: footerHint ? { hint: footerHint } : undefined,
		};
	}, [
		hit,
		hover,
		labels,
		colors,
		counts,
		otherIndex,
		otherMembers,
		isOtherHovered,
		isPinned,
		hint,
		onOtherMemberClick,
		xAxis,
		formatBound,
	]);

	// The menu opens where the tooltip was, which closes first.
	const handleMemberClick = useCallback(
		(row: TooltipRow<number>, event: ReactMouseEvent): void => {
			if (row.data === undefined) {
				return;
			}
			const rect = (event.currentTarget as Element)
				.closest('[data-chart-tooltip]')
				?.getBoundingClientRect();
			dismiss();
			onOtherMemberClick?.(row.data, {
				x: rect?.left ?? event.clientX,
				y: rect?.top ?? event.clientY,
			});
		},
		[dismiss, onOtherMemberClick],
	);

	if (!model) {
		return null;
	}

	return (
		<ChartTooltip
			model={model}
			isPinned={isPinned}
			canPin={canPin}
			onRowClick={canPickMember ? handleMemberClick : undefined}
			actions={actions}
			searchPlaceholder={SEARCH_GROUPS_PLACEHOLDER}
			testId="distribution-tooltip"
		/>
	);
}
