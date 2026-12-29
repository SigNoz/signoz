import { parseAsString, useQueryStates, UseQueryStatesReturn } from 'nuqs';
import {
	SELECTED_SPAN_ID_PARAM,
	TRACE_ID_PARAM,
} from 'pages/TraceDetailsV3/constants';

// `spanId` is shared with the trace views (useSelectedSpanId); same options.
const spanDrawerParams = {
	[TRACE_ID_PARAM]: parseAsString,
	[SELECTED_SPAN_ID_PARAM]: parseAsString,
};

export const useSpanDrawerParams = (): UseQueryStatesReturn<
	typeof spanDrawerParams
> => useQueryStates(spanDrawerParams, { shallow: false });
