import { useCallback, useMemo } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import {
	formatRowLabel,
	resolveRowIndex,
} from 'lib/uPlotV2/plugins/HeatmapPlugin/geometry';
import ChartTooltip from 'lib/visualization/tooltip/ChartTooltip';
import { groupedHint } from 'lib/visualization/tooltip/groupedHint';
import type { TooltipModel, TooltipRow } from 'lib/visualization/tooltip/types';

import { resolveNearestSeries } from '../../layout';
import {
	buildDistributionTooltipRows,
	buildOtherMemberRows,
} from './distributionTooltipContent';
import { DistributionTooltipProps } from './types';

/**
 * Laid out like the time-series tooltip: the hovered group above the divider, every
 * group below it, largest first. Over Other, the list is the groups Other sums, as
 * on Pie. The bucket comes from the live cursor, not uPlot's `cursor.idx`: that
 * snaps to the nearest bucket centre, which on uneven widths is often the neighbour.
 */
export default function DistributionTooltip({
	uPlotInstance,
	xAxis,
	layout,
	labels,
	colors,
	counts,
	otherMembers,
	onOtherMemberClick,
	formatBound,
	isPinned,
	dismiss,
	canPin,
	pinKey,
	hint,
}: DistributionTooltipProps): JSX.Element | null {
	// Read outside the memo: uPlot mutates the same instance on every move.
	const { left = -10, top = -10 } = uPlotInstance.cursor;

	const hover = useMemo(() => {
		if (left < 0 || top < 0) {
			return null;
		}
		const x = uPlotInstance.posToVal(left, 'x');
		const bucket = resolveRowIndex(xAxis.edges, x);
		if (bucket === null) {
			return null;
		}
		return {
			bucket,
			series: resolveNearestSeries(
				layout,
				bucket,
				x,
				uPlotInstance.posToVal(top, 'y'),
			),
		};
	}, [left, top, uPlotInstance, xAxis, layout]);

	// Other is drawn last.
	const otherIndex = otherMembers.length > 0 ? labels.length - 1 : null;
	const isOtherHovered = otherIndex !== null && hover?.series === otherIndex;
	const canPickMember = isOtherHovered && isPinned && !!onOtherMemberClick;

	const model = useMemo((): TooltipModel<number> | null => {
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
			pinKey={pinKey}
			onDismiss={dismiss}
			onRowClick={canPickMember ? handleMemberClick : undefined}
			testId="distribution-tooltip"
		/>
	);
}
