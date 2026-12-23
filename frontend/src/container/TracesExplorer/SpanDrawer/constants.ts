import { FLAMEGRAPH_SPAN_LIMIT } from 'pages/TraceDetailsV3/TraceFlamegraph/constants';

export const FLAMEGRAPH_UNAVAILABLE_TOOLTIP = `Flame graph is not available for traces over ${Math.floor(FLAMEGRAPH_SPAN_LIMIT / 1000)}k spans`;

/** Pixels; the pane resizes between `min` and `max`. */
export const TRACE_PANE_HEIGHT = { default: 320, min: 120, max: 640 };

/** The pane's share of the window at most, so a laptop screen keeps room for the span details. */
export const TRACE_PANE_MAX_WINDOW_SHARE = 0.5;

/** The drawer's trace views have no span filter. */
export const NO_FILTERED_SPANS: string[] = [];

/** Steps closer together than this are one run: a held ↓ or quick clicks. */
export const SPAN_DEBOUNCE_MS = 150;
