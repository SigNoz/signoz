import type {
	FC,
	MouseEvent as ReactMouseEvent,
	PointerEvent as ReactPointerEvent,
	RefObject,
} from 'react';
import type { TooltipInPortalProps } from '@visx/tooltip/lib/hooks/useTooltipInPortal';

export interface TopListRow {
	/**
	 * Unique per row and built from its group values, so it follows the row across
	 * refetches; labels can repeat (e.g. a legend with no `{{…}}`).
	 */
	key: string;
	label: string;
	/** True when every group value behind the label was missing, or the legend filled to blank. */
	isEmptyLabel: boolean;
	/** The ranked value, or null when the cell isn't a finite number ("NaN", "Inf", "n/a", null). */
	value: number | null;
	/** The cell as the server sent it, shown when `value` is null. */
	rawValue: unknown;
	/** Bar length: `value` over the largest positive value, 0–1. Zero for values ≤ 0 and null. */
	ratio: number;
	/** `value` over the sum of every row's value; null for null values and when any value is negative. */
	share: number | null;
	/** Source query, the drilldown target. */
	queryName: string;
	/** Group-by key → value, the drilldown filters. */
	labels: Record<string, string>;
	/** Group-by keys the row has no value for; drilldown filters them as missing. */
	missingLabels: string[];
}

export interface TopListData {
	rows: TopListRow[];
	/** Group-by columns behind each label; empty when the query has no group-by. */
	labelColumnNames: string[];
	/** The ranked value column. */
	valueColumnName: string;
	/** What the ranked value measures. Unlike `valueColumnName`, never the legend template. */
	valueName: string;
	/** Value columns after the first, which the ranking ignores. */
	ignoredValueColumns: string[];
	/** Other enabled queries and formulas, which the ranking ignores. */
	ignoredResults: string[];
	/** The group-by key the ranked query orders by, when it orders by one instead of its value. */
	orderedByGroupKey: string | null;
}

export interface UseTopListTooltipReturn {
	/** The pinned or hovered row, unless the tooltip is hidden or the row is gone. */
	row?: TopListRow;
	isPinned: boolean;
	top?: number;
	left?: number;
	show: (rowKey: string, event: ReactMouseEvent<HTMLElement>) => void;
	/** Hides a hovering tooltip; a pinned one stays. */
	hide: () => void;
	/** Hides a hovering tooltip when the pointer is over the list but not on a row. */
	hideOffRow: (event: ReactMouseEvent<HTMLElement>) => void;
	/**
	 * Holds the tooltip on a row at a viewport point until dismissed. `returnFocus`
	 * is the row a keyboard pin came from: focus moves into the actions, then back.
	 */
	pin: (
		rowKey: string,
		at: { x: number; y: number },
		returnFocus?: HTMLElement,
	) => void;
	/** Lets go of a pinned tooltip and hides it. */
	dismiss: () => void;
	/** The element the tooltip is positioned against. */
	listRef: (element: HTMLElement | null) => void;
	/** The tooltip itself: a keyboard pin moves focus into it. */
	tooltipRef: RefObject<HTMLDivElement>;
	/** The tooltip's `onPointerDownCapture`: a press inside it keeps the pin. */
	onPressInside: (event: ReactPointerEvent) => void;
	TooltipInPortal: FC<TooltipInPortalProps>;
}
