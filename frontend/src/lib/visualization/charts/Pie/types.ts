/**
 * Pie-local types. Kept out of the component / util files so each stays focused
 * (per the one-component-per-file + dedicated-types rules). Shared chart types
 * (PieSlice, PieChartProps) live in the parent charts/types.ts.
 */

import type {
	MouseEvent as ReactMouseEvent,
	PointerEvent as ReactPointerEvent,
	RefObject,
} from 'react';
import type { Hit } from 'lib/uPlotV2/interaction/types';
import type { LegendItem } from 'lib/uPlotV2/config/types';
import type { PieChartProps, PieSlice } from 'lib/visualization/charts/types';
import type { UseLegendVisibilityResult } from 'lib/visualization/hooks/useLegendVisibility';
import type { TooltipRow } from 'lib/visualization/tooltip/types';

export interface ScaledFontSizeArgs {
	text: string;
	baseSize: number;
	innerRadius: number;
}

/** Donut sizing for a given chart box: the outer/inner radii and the square it spans. */
export interface DonutGeometry {
	/** Outer diameter — feeds the visx Pie width/height and the render guard. */
	size: number;
	/** Outer radius of the donut ring. */
	radius: number;
	/** Inner radius (the hole) — also bounds the centre-total font. */
	innerRadius: number;
}

export interface ArcGeometry {
	/** Outer point where the leader label sits. */
	labelX: number;
	labelY: number;
	/** Elbow point where the leader line bends toward the label. */
	lineEndX: number;
	lineEndY: number;
	/** Anchor the label left/right depending on which half of the circle it's in. */
	textAnchor: 'start' | 'end';
}

export interface ParsedRgb {
	r: number;
	g: number;
	b: number;
}

export enum PieHitKind {
	Slice = 'pie-slice',
}

/** The hovered arc, Other included. */
export type PieSliceHit = Hit<PieHitKind.Slice, PieSlice>;

/** Resolved tooltip payload shown when a slice is hovered. */
export interface PieTooltipData {
	/** The slice, or one of its members, has actions. */
	canDrilldown: boolean;
	slice: TooltipRow;
	/** Grouped slice only: every member, largest first; each row's `data` is the member. */
	groupedMembers?: TooltipRow<PieSlice>[];
}

export type UsePieSlicesArgs = Pick<
	PieChartProps,
	'data' | 'isDarkMode' | 'id'
>;

export interface UsePieSlicesReturn extends Pick<
	UseLegendVisibilityResult,
	'focusedSeriesIndex' | 'setFocusedKey' | 'onLegendAction'
> {
	labels: string[];
	legendItems: LegendItem[];
	/** The drawn slices, Other included. */
	visibleData: PieSlice[];
	/** The arc colour of the series focused in the legend. */
	focusedColor: string | null;
}

export interface UsePieTooltipArgs {
	/** The drawn slices, Other included. */
	slices: PieSlice[];
	chartRef: RefObject<HTMLElement>;
	formatValue: (value: number) => string;
	setFocusedKey: (key: string | null) => void;
	onSliceClick: PieChartProps['onSliceClick'];
	canDrilldown: (slice: PieSlice) => boolean;
	/** Every slice click pins, for actions docked under the tooltip. */
	pinsOnClick: boolean;
}

export interface UsePieTooltipReturn {
	tooltipOpen: boolean;
	tooltipTop?: number;
	tooltipLeft?: number;
	tooltipData?: PieTooltipData;
	isPinned: boolean;
	pinnedSlice: PieSlice | null;
	unpin: () => void;
	/** The tooltip's `onPointerDownCapture`: a press inside it keeps the pin. */
	onPressInside: (event: ReactPointerEvent) => void;
	handleSliceHover: (
		slice: PieSlice,
		event: ReactMouseEvent<SVGGElement>,
	) => void;
	handleSliceLeave: () => void;
	handleSliceClick: (
		slice: PieSlice,
		event: ReactMouseEvent<SVGGElement>,
	) => void;
	handleMemberClick: (row: TooltipRow<PieSlice>, event: ReactMouseEvent) => void;
}
