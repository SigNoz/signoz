import type { CSSProperties } from 'react';

/** One line of a tooltip: a marked series value, a plain label/value pair, or a muted detail. */
export interface TooltipRow<D = never> {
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
	data?: D;
}

export interface TooltipSection<D = never> {
	id: string;
	/** Names the section when there is more than one, such as an axis. */
	title?: string;
	/** Column headings above the rows. */
	columns?: [string, string];
	rows: TooltipRow<D>[];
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
	/** What a click does right now, such as "Click for more actions". */
	hint?: string;
}

/** Everything a tooltip shows, as data. Charts build one; `ChartTooltip` draws it. */
export interface TooltipModel<D = never> {
	header?: TooltipHeaderModel;
	summary?: TooltipSummary;
	/** The hovered row, above the divider. */
	active?: TooltipRow<D> | null;
	sections: TooltipSection<D>[];
	footer?: TooltipFooterModel;
}

/** Hands an item's colour to the stylesheet, which tints from it. */
export interface SeriesColorStyle extends CSSProperties {
	'--series-color'?: string;
}
