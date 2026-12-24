import { useMemo } from 'react';
import type { PrecisionOption } from 'components/Graph/types';
import type { TooltipRenderArgs } from 'lib/uPlotV2/components/types';
import { isHit } from 'lib/uPlotV2/interaction/isHit';
import {
	type ScatterChannels,
	ScatterHitKind,
	type ScatterPointHit,
	type ScatterPointLabel,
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
	hit,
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
			isHit<ScatterPointHit>(hit, ScatterHitKind.Point)
				? buildScatterTooltip({
						u: uPlotInstance,
						point: hit.data,
						channels,
						resolvePointGroupValues,
						decimalPrecision,
						hint: isPinned ? undefined : hint,
					})
				: null,
		[
			uPlotInstance,
			hit,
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
