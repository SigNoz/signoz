import { useCallback, useRef } from 'react';
import { isHit } from 'lib/uPlotV2/interaction/isHit';
import type { ChartClickData } from 'lib/uPlotV2/plugins/TooltipPlugin/types';

import { resolveClickedGroup } from './topGroups';
import {
	type DistributionBarHit,
	DistributionHitKind,
	type UseDistributionBarClickArgs,
	type UseDistributionBarClickReturn,
} from './types';

/** The drawn group the click's hit names; null off a bar. */
function resolveDrawnIndex({ hit }: ChartClickData): number | null {
	return isHit<DistributionBarHit>(hit, DistributionHitKind.Bar)
		? hit.data.series
		: null;
}

/**
 * Resolves a plot click to the group under it. A click on Other pins the tooltip instead,
 * as Pie's Other does, so one of its groups can be picked; an empty bucket reports none.
 */
export function useDistributionBarClick({
	drawn,
	series,
	colors,
	onBarClick,
}: UseDistributionBarClickArgs): UseDistributionBarClickReturn {
	const onBarClickRef = useRef(onBarClick);
	onBarClickRef.current = onBarClick;

	const handleClick = useCallback(
		(data: ChartClickData): void => {
			const clicked = resolveClickedGroup(drawn, resolveDrawnIndex(data), series);
			if (clicked) {
				onBarClickRef.current?.({
					...clicked,
					coordinates: { x: data.absoluteMouseX, y: data.absoluteMouseY },
				});
			}
		},
		[drawn, series],
	);

	const shouldPinOnClick = useCallback(
		(data: ChartClickData): boolean => {
			const drawnIndex = resolveDrawnIndex(data);
			return drawnIndex !== null && drawn.sourceIndexes[drawnIndex] === null;
		},
		[drawn],
	);

	const handleOtherMemberClick = useCallback(
		(sourceIndex: number, coordinates: { x: number; y: number }): void => {
			onBarClickRef.current?.({
				series: series[sourceIndex],
				color: colors[sourceIndex],
				coordinates,
			});
		},
		[series, colors],
	);

	return {
		onClick: onBarClick ? handleClick : undefined,
		onOtherMemberClick: onBarClick ? handleOtherMemberClick : undefined,
		shouldPinOnClick:
			drawn.otherSourceIndexes.length > 0 ? shouldPinOnClick : undefined,
	};
}
