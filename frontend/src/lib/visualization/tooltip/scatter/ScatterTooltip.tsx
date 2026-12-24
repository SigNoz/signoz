import { type ReactNode, useMemo } from 'react';
import type { PrecisionOption } from 'lib/visualization/format/precision';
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
	hint?: string;
	/** Rendered under the rows, live: a pinned tooltip's actions. */
	actions?: ReactNode;
}

export default function ScatterTooltip({
	uPlotInstance,
	hit,
	isPinned,
	channels,
	resolvePointGroupValues,
	decimalPrecision,
	canPin,
	hint,
	actions,
}: ScatterTooltipProps): JSX.Element | null {
	const model = useMemo(
		() =>
			isHit<ScatterPointHit>(hit, ScatterHitKind.Point)
				? buildScatterTooltip({
						uPlotInstance,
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
			actions={actions}
			testId="scatter-tooltip"
		/>
	);
}
