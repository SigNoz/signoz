import type { ExtendedSeries } from 'lib/uPlotV2/config/types';
import { formatTimestampOmittingTodaysDate } from 'utils/timeUtils';

import type { TooltipModel, TooltipSection } from './model';
import { buildSeriesRows, type SeriesRowsArgs } from './seriesRows';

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

/** Rows grouped by the scale they are drawn on; one section when every series shares it. */
function sectionsByScale(
	u: uPlot,
	rows: ReturnType<typeof buildSeriesRows>,
): TooltipSection[] {
	const byScale = new Map<string, TooltipSection>();
	for (const row of rows) {
		const scale =
			(row.seriesIndex != null && u.series[row.seriesIndex]?.scale) || 'y';
		const section = byScale.get(scale) ?? { id: scale, rows: [] };
		section.rows.push(row);
		byScale.set(scale, section);
	}
	const sections = [...byScale.values()];
	if (sections.length > 1) {
		for (const section of sections) {
			section.title = section.id;
		}
	}
	return sections;
}

/** The tooltip of a chart with one row per series at a shared x. */
export function buildSeriesTooltip({
	timezone,
	showHeader = true,
	dateFormat,
	hint,
	activeSeriesIndex,
	...rowArgs
}: SeriesTooltipArgs): TooltipModel {
	const { u } = rowArgs;
	const rows = buildSeriesRows(rowArgs);
	const active =
		activeSeriesIndex == null
			? null
			: (rows.find((row) => row.seriesIndex === activeSeriesIndex) ?? null);

	const cursorIdx = u.cursor.idx;
	const timestamp = cursorIdx == null ? undefined : u.data[0]?.[cursorIdx];
	const header =
		showHeader && timestamp != null
			? {
					title: formatTimestampOmittingTodaysDate(
						timestamp * 1000,
						timezone,
						dateFormat,
					),
					partial: u.series.some(
						(series: ExtendedSeries) =>
							series.show && series.partialTimestamps?.has(timestamp),
					),
				}
			: undefined;

	// A lone row that is the active one collapses into it.
	const listed = rows.length === 1 && active ? [] : rows;

	return {
		header,
		active,
		sections: sectionsByScale(u, listed),
		footer: hint ? { hint } : undefined,
	};
}
