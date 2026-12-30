import type { TooltipModel, TooltipRow } from 'lib/visualization/tooltip/types';

import {
	formatPercentileEstimate,
	formatPercentileName,
} from '../../percentiles';
import type { DistributionPercentile } from '../../types';
import { DistributionOtherMember } from './types';

function toRow(
	id: string,
	label: string,
	color: string,
	count: number,
	isActive: boolean,
): { row: TooltipRow; value: number } {
	return {
		value: count,
		row: { id, label, value: count.toLocaleString(), color, active: isActive },
	};
}

const byValueDesc = (a: { value: number }, b: { value: number }): number =>
	b.value - a.value;

/**
 * Every drawn group's row for `bucket`, largest first, as the time-series tooltip
 * sorts; the hovered one is also returned as `active`.
 */
export function buildDistributionTooltipRows({
	labels,
	colors,
	counts,
	bucket,
	hoveredSeries,
	formatLabel,
}: {
	labels: string[];
	colors: string[];
	/** `counts[series][bucket]`. */
	counts: number[][];
	bucket: number;
	hoveredSeries: number | null;
	formatLabel: (label: string, series: number) => string;
}): { active: TooltipRow | null; rows: TooltipRow[]; total: number } {
	const entries = labels.map((label, series) =>
		toRow(
			`group-${series}`,
			formatLabel(label, series),
			colors[series],
			counts[series]?.[bucket] ?? 0,
			series === hoveredSeries,
		),
	);
	return {
		active: entries.find((entry) => entry.row.active)?.row ?? null,
		rows: [...entries].sort(byValueDesc).map((entry) => entry.row),
		total: entries.reduce((sum, entry) => sum + entry.value, 0),
	};
}

/** Every member of Other with its count in `bucket`, largest first. The row's
 *  `data` is the member's source index, for the drill-down. */
export function buildOtherMemberRows({
	members,
	bucket,
}: {
	members: DistributionOtherMember[];
	bucket: number;
}): TooltipRow<number>[] {
	return members
		.map((member) => ({
			...toRow(
				`member-${member.sourceIndex}`,
				member.label,
				member.color,
				member.counts[bucket] ?? 0,
				false,
			),
			sourceIndex: member.sourceIndex,
		}))
		.sort(byValueDesc)
		.map((entry) => ({ ...entry.row, data: entry.sourceIndex }));
}

/** A marker's card: one line per percentile on its spot, with its estimate. */
export function buildPercentileTooltip(
	members: DistributionPercentile[],
	formatBound: (value: number) => string,
): TooltipModel {
	return {
		header: { title: members.length > 1 ? 'Percentiles' : 'Percentile' },
		sections: [
			{
				id: 'percentiles',
				rows: members.map((marker) => ({
					id: formatPercentileName(marker.percentile),
					label: formatPercentileName(marker.percentile),
					value: formatPercentileEstimate(marker, formatBound),
				})),
			},
		],
	};
}
