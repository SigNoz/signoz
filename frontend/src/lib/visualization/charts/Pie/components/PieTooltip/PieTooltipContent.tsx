import { useMemo, type MouseEvent as ReactMouseEvent } from 'react';
import ChartTooltip from 'lib/visualization/tooltip/ChartTooltip';
import { groupedHint } from 'lib/visualization/tooltip/groupedHint';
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
	onUnpin: () => void;
}

/** Hovered slice's label and value, in the timeseries tooltip's look; a grouped slice also lists its members. */
export default function PieTooltipContent({
	data,
	isPinned,
	canDrilldown,
	onMemberClick,
	onUnpin,
}: PieTooltipContentProps): JSX.Element {
	const { slice, groupedMembers } = data;
	const model = useMemo((): TooltipModel<PieSlice> => {
		const hint = groupedMembers
			? groupedHint(isPinned, canDrilldown)
			: canDrilldown
				? 'Click to drilldown'
				: undefined;
		return {
			header: isPinned
				? { title: `${groupedMembers?.length ?? 0} series` }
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
			onDismiss={onUnpin}
			onRowClick={isPinned && canDrilldown ? onMemberClick : undefined}
			className={styles.body}
			testId="pie-tooltip-body"
		/>
	);
}
