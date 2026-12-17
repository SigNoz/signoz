/** One line of a tooltip: a marked series value, a plain label/value pair, or a muted detail. */
export interface TooltipRow {
	id: string;
	label: string;
	value: string;
	/** Marker and text colour; a row without one is a plain label/value pair. */
	color?: string;
	/** The hovered or matched row: full weight, the rest recede. */
	active?: boolean;
	muted?: boolean;
	/** A third column, such as a share of the total. */
	extra?: string;
	/** uPlot's index, for hosts that act on a row. */
	seriesIndex?: number;
	/** Anything the chart needs back when the row is clicked. */
	data?: unknown;
}

export interface TooltipSection {
	id: string;
	/** Names the section when there is more than one, such as an axis. */
	title?: string;
	/** Column headings above the rows. */
	columns?: [string, string];
	rows: TooltipRow[];
}

export interface TooltipHeaderModel {
	title: string;
	/** Marker beside the title, for a single item's card. */
	color?: string;
	subtitle?: string;
	/** The point's bucket does not cover a full step. */
	partial?: boolean;
	/** The one group the view is narrowed to. */
	filter?: { label: string; color: string };
}

/** A bold label/value line under the header: a bucket and its count. */
export interface TooltipSummary {
	label: string;
	value: string;
}

export interface TooltipFooterModel {
	/** What a click does right now, such as "Click to drilldown". */
	hint?: string;
}

/** Everything a tooltip shows, as data. Charts build one; `ChartTooltip` draws it. */
export interface TooltipModel {
	header?: TooltipHeaderModel;
	summary?: TooltipSummary;
	/** The hovered row, above the divider. */
	active?: TooltipRow | null;
	sections: TooltipSection[];
	footer?: TooltipFooterModel;
}

export const rowCount = (model: TooltipModel): number =>
	model.sections.reduce((count, section) => count + section.rows.length, 0);
