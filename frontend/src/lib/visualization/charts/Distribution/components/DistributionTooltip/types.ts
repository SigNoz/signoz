import type { ReactNode } from 'react';
import type { TooltipRenderArgs } from 'lib/uPlotV2/components/types';

import type { DistributionXAxis } from '../../types';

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
	'hit' | 'isPinned' | 'dismiss'
> {
	xAxis: DistributionXAxis;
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
	/** What a click does, shown while unpinned. */
	hint?: string;
	/** Rendered under the rows, live: a pinned tooltip's actions. */
	actions?: ReactNode;
}
