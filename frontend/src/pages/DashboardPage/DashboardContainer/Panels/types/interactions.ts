import type { SeriesPointSelectionDTO } from '@signozhq/noz-client';
import type { ChartClickData } from 'lib/uPlotV2/plugins/TooltipPlugin/types';

import type { PanelKind } from './panelKind';

type DragSelect = (start: number, end: number) => void;

/** Close the standalone View modal — fired by the chart's graph-manager Save/Cancel. */
type CloseStandaloneView = () => void;

/** A pinned tooltip; `point` is absent when no single series was under the cursor. */
export interface PanelPin {
	point?: SeriesPointSelectionDTO;
}

/** Time charts report their pinned tooltip, then null once it's unpinned. */
export type PinChange = (pin: PanelPin | null) => void;

/** The chart's own report of a pin, before the panel reads its point. */
export type ChartPinChange = (clickData: ChartClickData | null) => void;

/**
 * Per-kind interaction props — each kind exposes only the gestures it supports.
 * Keyed by `PanelKind`; `PanelRendererProps<K>` indexes this, so a missing kind
 * is a compile error there. Clicks are not here: every kind that has actions
 * takes them through `BaseRendererProps.interactions`.
 */
export type PanelInteractionMap = Record<PanelKind, object> & {
	'signoz/TimeSeriesPanel': {
		onDragSelect?: DragSelect;
		onCloseStandaloneView?: CloseStandaloneView;
		onPinChange?: PinChange;
	};
	'signoz/BarChartPanel': {
		onDragSelect?: DragSelect;
		onCloseStandaloneView?: CloseStandaloneView;
		onPinChange?: PinChange;
	};
	'signoz/AreaChartPanel': {
		onDragSelect?: DragSelect;
		onCloseStandaloneView?: CloseStandaloneView;
		onPinChange?: PinChange;
	};
	'signoz/HeatmapPanel': { onDragSelect?: DragSelect };
};

/**
 * Widest interaction surface — used where the kind isn't known statically (the
 * registry render boundary). The supertype the per-kind shapes are cast to once.
 */
export interface AnyPanelInteractionProps {
	onDragSelect?: DragSelect;
	onCloseStandaloneView?: CloseStandaloneView;
	onPinChange?: PinChange;
}
