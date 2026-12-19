import type { ReactNode } from 'react';
import { BaseAutocompleteData } from 'types/api/queryBuilder/queryAutocompleteResponse';

import type { TooltipRenderArgs } from '../../components/types';
import type { UPlotConfigBuilder } from '../../config/UPlotConfigBuilder';
import {
	DashboardCursorSync,
	type Hit,
	SyncTooltipFilterMode,
} from '../../interaction/types';

export { DashboardCursorSync, SyncTooltipFilterMode };

export const TOOLTIP_OFFSET = 10;

// Default key that pins the tooltip while hovering over the chart.
export const DEFAULT_PIN_TOOLTIP_KEY = 'p';

export interface TooltipSyncMetadata {
	yAxisUnit?: string;
	groupByPerQuery?: Record<string, BaseAutocompleteData[]>;
	filterMode?: SyncTooltipFilterMode;
}

export interface TooltipPluginProps {
	config: UPlotConfigBuilder;
	canPinTooltip?: boolean;
	/** Key that pins the tooltip while hovering. Defaults to DEFAULT_PIN_TOOLTIP_KEY ('p'). */
	pinKey?: string;
	/** Called when the user clicks the uPlot overlay. Receives resolved click data. */
	onClick?: (clickData: ChartClickData) => void;
	/** With `canPinTooltip`, a click it returns true for pins the tooltip instead of calling `onClick`. */
	shouldPinOnClick?: (clickData: ChartClickData) => boolean;
	/** Called with the point when the tooltip pins, and with null when it unpins or unmounts. */
	onPinChange?: (clickData: ChartClickData | null) => void;
	syncMode?: DashboardCursorSync;
	syncKey?: string;
	syncMetadata?: TooltipSyncMetadata;
	render: (args: TooltipRenderArgs) => ReactNode;
	pinnedTooltipElement?: (clickData: ChartClickData) => ReactNode;
	maxWidth?: number;
	maxHeight?: number;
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
