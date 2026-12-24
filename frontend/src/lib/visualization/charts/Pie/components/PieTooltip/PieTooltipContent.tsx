import {
	useMemo,
	type MouseEvent as ReactMouseEvent,
	type ReactNode,
} from 'react';
import ChartTooltip from 'lib/visualization/tooltip/ChartTooltip';
import { groupedHint } from 'lib/visualization/tooltip/groupedHint';
import { DRILLDOWN_HINT } from 'lib/visualization/tooltip/hints';
import type { TooltipModel, TooltipRow } from 'lib/visualization/tooltip/types';

import type { PieSlice } from 'lib/visualization/charts/types';
import { PieTooltipData } from 'lib/visualization/charts/Pie/types';

import styles from 'lib/visualization/charts/Pie/components/PieTooltip/PieTooltip.module.scss';

interface PieTooltipContentProps {
	data: PieTooltipData;
	/** Pinned by a click on a grouped slice: its members become drill-down targets. */
	isPinned: boolean;
	canDrilldown: boolean;
	onMemberClick: (row: TooltipRow<PieSlice>, event: ReactMouseEvent) => void;
	/** Docked under a pinned plain slice. */
	actions?: ReactNode;
}

/** Hovered slice's label and value, in the timeseries tooltip's look; a grouped slice also lists its members. */
export default function PieTooltipContent({
	data,
	isPinned,
	canDrilldown,
	onMemberClick,
	actions,
}: PieTooltipContentProps): JSX.Element {
	const { slice, groupedMembers } = data;
	const model = useMemo((): TooltipModel<PieSlice> => {
		let hint: string | undefined;
		if (groupedMembers) {
			hint = groupedHint(isPinned, canDrilldown);
		} else if (canDrilldown && !isPinned) {
			hint = DRILLDOWN_HINT;
		}
		return {
			header:
				isPinned && groupedMembers
					? { title: `${groupedMembers.length} series` }
					: undefined,
			active: slice,
			sections: groupedMembers ? [{ id: 'members', rows: groupedMembers }] : [],
			footer: hint && !(isPinned && !canDrilldown) ? { hint } : undefined,
		};
	}, [slice, groupedMembers, isPinned, canDrilldown]);

	return (
		<ChartTooltip
			model={model}
			isPinned={isPinned}
			canPin={false}
			onRowClick={isPinned && canDrilldown ? onMemberClick : undefined}
			actions={actions}
			className={styles.body}
			testId="pie-tooltip-body"
		/>
	);
}
