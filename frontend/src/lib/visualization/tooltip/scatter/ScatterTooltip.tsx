import { useMemo } from 'react';
import type { PrecisionOption } from 'components/Graph/types';
import type { TooltipRenderArgs } from 'lib/uPlotV2/components/types';
import type {
	ScatterChannels,
	ScatterPointLabel,
} from 'lib/uPlotV2/plugins/ScatterPlugin/types';

import ChartTooltip from '../ChartTooltip';
import { buildScatterTooltip } from './buildScatterTooltip';

export interface ScatterTooltipProps extends TooltipRenderArgs {
	channels: ScatterChannels;
	resolvePointGroupValues?: (
		seriesIndex: number,
		dataIndex: number,
	) => ScatterPointLabel[];
	decimalPrecision?: PrecisionOption;
	canPin?: boolean;
	pinKey?: string;
	hint?: string;
}

export default function ScatterTooltip({
	uPlotInstance,
	dataIndexes,
	seriesIndex,
	isPinned,
	dismiss,
	channels,
	resolvePointGroupValues,
	decimalPrecision,
	canPin,
	pinKey,
	hint,
}: ScatterTooltipProps): JSX.Element | null {
	const model = useMemo(
		() =>
			buildScatterTooltip({
				u: uPlotInstance,
				seriesIndex,
				dataIndexes,
				channels,
				resolvePointGroupValues,
				decimalPrecision,
				hint: isPinned ? undefined : hint,
			}),
		[
			uPlotInstance,
			seriesIndex,
			dataIndexes,
			channels,
			resolvePointGroupValues,
			decimalPrecision,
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
			testId="scatter-tooltip"
		/>
	);
}
