import type { TooltipRenderArgs } from 'lib/uPlotV2/components/types';

import type { DistributionBarsLayout, DistributionXAxis } from '../../types';

/** A group summed into Other, listed under it. */
export interface DistributionOtherMember {
	/** Index among the source series. */
	sourceIndex: number;
	label: string;
	color: string;
	/** Per bucket. */
	counts: number[];
}

export interface DistributionTooltipProps extends Pick<
	TooltipRenderArgs,
	'uPlotInstance' | 'isPinned' | 'dismiss'
> {
	xAxis: DistributionXAxis;
	layout: DistributionBarsLayout;
	labels: string[];
	colors: string[];
	/** `counts[series][bucket]`. */
	counts: number[][];
	/** The groups summed into Other, the last drawn group; empty when there is none. */
	otherMembers: DistributionOtherMember[];
	/** Drills into a member of Other, picked from the pinned tooltip. */
	onOtherMemberClick?: (
		sourceIndex: number,
		coordinates: { x: number; y: number },
	) => void;
	formatBound: (value: number) => string;
	canPin?: boolean;
	pinKey?: string;
	/** What a click does, shown while unpinned. */
	hint?: string;
}
