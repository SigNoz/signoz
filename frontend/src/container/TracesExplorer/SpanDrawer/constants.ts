import { FLAMEGRAPH_SPAN_LIMIT } from 'pages/TraceDetailsV3/TraceFlamegraph/constants';

export const FLAMEGRAPH_UNAVAILABLE_TOOLTIP = `Flame graph is not available for traces over ${Math.floor(FLAMEGRAPH_SPAN_LIMIT / 1000)}k spans`;

/** Pixels; the pane resizes between `min` and `max`. */
export const TRACE_PANE_HEIGHT = { default: 320, min: 120, max: 640 };

/** The drawer's trace views have no span filter. */
export const NO_FILTERED_SPANS: string[] = [];
