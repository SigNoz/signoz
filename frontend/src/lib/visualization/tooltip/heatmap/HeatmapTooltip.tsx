import { useMemo } from 'react';
import type { Timezone } from 'components/CustomTimePicker/timezoneUtils';
import { isHit } from 'lib/uPlotV2/interaction/isHit';
import type { TooltipRenderArgs } from 'lib/uPlotV2/components/types';
import {
	type HeatmapCellHit,
	HeatmapHitKind,
} from 'lib/uPlotV2/plugins/HeatmapPlugin/types';
import { useTimezone } from 'providers/Timezone';

import ChartTooltip from '../ChartTooltip';
import { SEARCH_GROUPS_PLACEHOLDER } from '../hints';
import {
	buildHeatmapTooltip,
	type HeatmapTooltipArgs,
} from './buildHeatmapTooltip';

export interface HeatmapTooltipProps
	extends
		Pick<TooltipRenderArgs, 'uPlotInstance' | 'hit' | 'isPinned'>,
		Omit<HeatmapTooltipArgs, 'uPlotInstance' | 'cell' | 'timezone'> {
	timezone?: Timezone;
	canPin?: boolean;
}

export default function HeatmapTooltip({
	uPlotInstance,
	hit,
	isPinned,
	timezone,
	canPin,
	hint,
	...args
}: HeatmapTooltipProps): JSX.Element | null {
	const { timezone: userTimezone } = useTimezone();
	const resolvedTimezone = timezone?.value ?? userTimezone.value;
	const cell = isHit<HeatmapCellHit>(hit, HeatmapHitKind.Cell) ? hit.data : null;
	const {
		yAxis,
		step,
		series,
		visibleGroups,
		groupColor,
		bucketLabel,
		yAxisUnit,
		decimalPrecision,
	} = args;

	const model = useMemo(
		() =>
			cell
				? buildHeatmapTooltip({
						uPlotInstance,
						cell,
						yAxis,
						step,
						series,
						visibleGroups,
						groupColor,
						bucketLabel,
						yAxisUnit,
						decimalPrecision,
						timezone: resolvedTimezone,
						hint: isPinned ? undefined : hint,
					})
				: null,
		[
			uPlotInstance,
			cell,
			yAxis,
			step,
			series,
			visibleGroups,
			groupColor,
			bucketLabel,
			yAxisUnit,
			decimalPrecision,
			resolvedTimezone,
			hint,
			isPinned,
		],
	);
	if (!model) {
		return null;
	}
	return (
		<ChartTooltip
			model={model}
			isPinned={isPinned}
			canPin={canPin}
			searchPlaceholder={SEARCH_GROUPS_PLACEHOLDER}
			testId="heatmap-tooltip"
		/>
	);
}
