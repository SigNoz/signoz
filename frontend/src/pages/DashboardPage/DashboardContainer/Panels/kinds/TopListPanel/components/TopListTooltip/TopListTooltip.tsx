import { useMemo } from 'react';
import type { PrecisionOption } from 'components/Graph/types';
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
			footer: hint ? { hint } : undefined,
		};
	}, [row, valueName, unit, precision, thresholds, barColor, showShare, hint]);

	return (
		<ChartTooltip
			model={model}
			isPinned={false}
			canPin={false}
			onDismiss={(): void => {}}
			testId="top-list-tooltip"
		/>
	);
}

export default TopListTooltip;
