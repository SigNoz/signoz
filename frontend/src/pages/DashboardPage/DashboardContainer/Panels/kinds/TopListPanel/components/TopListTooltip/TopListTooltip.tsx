import { type ReactNode, useMemo } from 'react';
import type { PrecisionOption } from 'lib/visualization/format/precision';
import ChartTooltip from 'lib/visualization/tooltip/ChartTooltip';
import type { TooltipModel } from 'lib/visualization/tooltip/types';

import type { PanelThreshold } from '../../../../types/threshold';
import type { TopListRow } from '../../types';
import {
	ACCENT_COLOR,
	getTooltipContent,
	resolveRowColors,
} from '../../utils/rowDisplay';

interface TopListTooltipProps {
	row: TopListRow;
	/** What the values measure. */
	valueName: string;
	unit?: string;
	precision?: PrecisionOption;
	thresholds: PanelThreshold[];
	/** Bar color where no threshold recolours it; unset uses the accent. */
	barColor?: string;
	showShare: boolean;
	/** What a click does; none when rows aren't clickable. */
	hint?: string;
	isPinned?: boolean;
	/** Docked under a pinned tooltip: the row's actions. */
	actions?: ReactNode;
}

function TopListTooltip({
	row,
	valueName,
	unit,
	precision,
	thresholds,
	barColor,
	showShare,
	hint,
	isPinned = false,
	actions,
}: TopListTooltipProps): JSX.Element {
	const model = useMemo((): TooltipModel => {
		const { rows, mutedRows } = getTooltipContent(row, {
			valueName,
			unit,
			precision,
			showShare,
		});
		const colors = resolveRowColors(row.value, thresholds, unit, barColor);
		return {
			header: { title: row.label, color: colors.barColor ?? ACCENT_COLOR },
			sections: [
				{ id: 'values', rows },
				{ id: 'labels', rows: mutedRows.map((item) => ({ ...item, muted: true })) },
			],
			footer: hint && !isPinned ? { hint } : undefined,
		};
	}, [
		row,
		valueName,
		unit,
		precision,
		thresholds,
		barColor,
		showShare,
		hint,
		isPinned,
	]);

	return (
		<ChartTooltip
			model={model}
			isPinned={isPinned}
			canPin={false}
			actions={actions}
			testId="top-list-tooltip"
		/>
	);
}

export default TopListTooltip;
