import type { ExtendedSeries } from 'lib/uPlotV2/config/types';

import type { TooltipModel } from './types';
import { buildSeriesRows, type SeriesRowsArgs } from './seriesRows';
import { formatTooltipWindow, resolveTooltipWindow } from './window';

export interface SeriesTooltipArgs extends SeriesRowsArgs {
	activeSeriesIndex: number | null;
	/** IANA zone the header's time is shown in. */
	timezone: string;
	/** Histogram has no time axis, so it shows no header. */
	showHeader?: boolean;
	/** Overrides the default, which drops the date for a point on the current day. */
	dateFormat?: string;
	hint?: string;
}

/** The tooltip of a chart with one row per series at a shared x: the window
 *  the point covers on top, the hovered series first. */
export function buildSeriesTooltip({
	timezone,
	showHeader = true,
	dateFormat,
	hint,
	activeSeriesIndex,
	...rowArgs
}: SeriesTooltipArgs): TooltipModel {
	const { uPlotInstance } = rowArgs;
	const rows = buildSeriesRows(rowArgs);
	const active =
		activeSeriesIndex == null
			? null
			: (rows.find((row) => row.seriesIndex === activeSeriesIndex) ?? null);

	// On a gappy series the row reads its own nearest point, not the cursor's.
	const headerIdx =
		(active && activeSeriesIndex != null
			? rowArgs.dataIndexes[activeSeriesIndex]
			: null) ?? uPlotInstance.cursor.idx;
	const tooltipWindow =
		showHeader && headerIdx != null && uPlotInstance.data[0]
			? resolveTooltipWindow(uPlotInstance.data[0], headerIdx)
			: null;
	const header = tooltipWindow
		? {
				title: formatTooltipWindow(
					tooltipWindow.start,
					tooltipWindow.end,
					timezone,
					dateFormat,
				),
				partial: uPlotInstance.series.some(
					(series: ExtendedSeries) =>
						series.show && series.partialTimestamps?.has(tooltipWindow.start),
				),
			}
		: undefined;

	return {
		header,
		active,
		sections: [{ id: 'series', rows }],
		footer: hint ? { hint } : undefined,
	};
}
