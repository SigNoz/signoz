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
	/** What a click does right now, such as "Click for more actions". */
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

/** The rows as the tooltip shows them: the active one first, then the sections. */
export const rowOrder = (model: TooltipModel): string[] => [
	...(model.active ? [model.active.id] : []),
	...model.sections
		.flatMap((section) => section.rows.map((row) => row.id))
		.filter((id) => id !== model.active?.id),
];

/**
 * A pinned list keeps the order it was pinned with: the active row is marked where
 * it sits instead of floating above the divider, so picking another leaves every
 * row in place.
 */
export function holdRowOrder(
	model: TooltipModel,
	order: readonly string[],
): TooltipModel {
	const rank = new Map(order.map((id, index) => [id, index]));
	const byRank = (a: TooltipRow, b: TooltipRow): number =>
		(rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity);
	return {
		...model,
		active: null,
		sections: model.sections.map((section) => ({
			...section,
			rows: [...section.rows]
				.sort(byRank)
				.map((row) => ({ ...row, active: row.id === model.active?.id })),
		})),
	};
}
