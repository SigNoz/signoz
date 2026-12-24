import type { ReactNode } from 'react';

import type { TooltipRenderArgs } from '../../components/types';
import type { UPlotConfigBuilder } from '../../config/UPlotConfigBuilder';
import type {
	DashboardCursorSync,
	Hit,
	SyncMeta,
} from '../../interaction/types';

export const TOOLTIP_OFFSET = 10;

export interface TooltipPluginProps {
	config: UPlotConfigBuilder;
	/** A click pins the tooltip instead of calling `onClick`. */
	canPinTooltip?: boolean;
	/** Called when the user clicks the uPlot overlay. Receives resolved click data. */
	onClick?: (clickData: ChartClickData) => void;
	/** Called with the point when the tooltip pins, and with null when it unpins or unmounts. */
	onPinChange?: (clickData: ChartClickData | null) => void;
	syncMode?: DashboardCursorSync;
	syncKey?: string;
	syncMetadata?: SyncMeta;
	render: (args: TooltipRenderArgs) => ReactNode;
	maxWidth?: number;
	portalRoot?: HTMLElement | null;
}

export interface ChartClickData {
	/** What was under the cursor, as the chart resolved it. */
	hit: Hit;
	xValue: number;
	yValue: number;
	focusedSeries: {
		seriesIndex: number;
		seriesName: string;
		value: number;
		color: string;
	} | null;
	clickedDataTimestamp: number;
	mouseX: number;
	mouseY: number;
	absoluteMouseX: number;
	absoluteMouseY: number;
}

export interface TooltipLayout {
	width: number;
	height: number;
}

/** Which side of the anchor the tooltip sits on; remembered so it doesn't
 *  flip back and forth at the edge. */
export interface TooltipSide {
	horizontalOffset: number;
	verticalOffset: number;
}
