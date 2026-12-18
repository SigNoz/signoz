import { parseAsString, useQueryStates, UseQueryStatesReturn } from 'nuqs';
import { SELECTED_SPAN_ID_PARAM } from 'pages/TraceDetailsV3/hooks/useSelectedSpanId';

// `spanId` is shared with the trace views (useSelectedSpanId); same options.
const spanDrawerParams = {
	traceId: parseAsString,
	[SELECTED_SPAN_ID_PARAM]: parseAsString,
};

/** The url params of the span open in the drawer. */
export const useSpanDrawerParams = (): UseQueryStatesReturn<
	typeof spanDrawerParams
> => useQueryStates(spanDrawerParams, { shallow: false });
