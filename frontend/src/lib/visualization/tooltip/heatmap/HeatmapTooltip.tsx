import { useMemo } from 'react';
import type { Timezone } from 'components/CustomTimePicker/timezoneUtils';
import type { TooltipRenderArgs } from 'lib/uPlotV2/components/types';
import { useTimezone } from 'providers/Timezone';

import ChartTooltip from '../ChartTooltip';
import {
	buildHeatmapTooltip,
	type HeatmapTooltipArgs,
} from './buildHeatmapTooltip';

export interface HeatmapTooltipProps
	extends
		Pick<TooltipRenderArgs, 'uPlotInstance' | 'isPinned' | 'dismiss'>,
		Omit<HeatmapTooltipArgs, 'uPlotInstance' | 'timezone'> {
	timezone?: Timezone;
	canPin?: boolean;
	pinKey?: string;
}

export default function HeatmapTooltip({
	uPlotInstance,
	isPinned,
	dismiss,
	timezone,
	canPin,
	pinKey,
	hint,
	...args
}: HeatmapTooltipProps): JSX.Element | null {
	const { timezone: userTimezone } = useTimezone();
	const resolvedTimezone = timezone?.value ?? userTimezone.value;
	// uPlot mutates the same instance on every move; the cursor is the dependency.
	const { left = -10, top = -10 } = uPlotInstance.cursor;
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
			buildHeatmapTooltip({
				uPlotInstance,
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
			}),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[
			uPlotInstance,
			left,
			top,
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
			pinKey={pinKey}
			onDismiss={dismiss}
			testId="heatmap-tooltip"
		/>
	);
}
