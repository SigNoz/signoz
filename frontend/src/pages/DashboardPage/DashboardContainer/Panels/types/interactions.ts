import type { PanelKind } from './panelKind';

type DragSelect = (start: number, end: number) => void;

/** Close the standalone View modal — fired by the chart's graph-manager Save/Cancel. */
type CloseStandaloneView = () => void;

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
	};
	'signoz/BarChartPanel': {
		onDragSelect?: DragSelect;
		onCloseStandaloneView?: CloseStandaloneView;
	};
	'signoz/AreaChartPanel': {
		onDragSelect?: DragSelect;
		onCloseStandaloneView?: CloseStandaloneView;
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
}
