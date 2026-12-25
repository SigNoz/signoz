import type { UseQueryOptions } from '@tanstack/react-query';
import type { RenderErrorResponseDTO } from 'api/generated/services/sigNoz.schemas';
import type { ErrorType } from 'api/generatedAPIInstance';
import getTraceV4 from 'api/trace/getTraceV4';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import type { GetTraceV4PayloadProps } from 'types/api/trace/getTraceV3';

import type { TraceV4Response } from './types';

/** A trace loaded on row hover opens without a second request. */
export const TRACE_PREFETCH_STALE_TIME_MS = 10_000;

export function getTraceV4QueryOptions(props: GetTraceV4PayloadProps): Pick<
	UseQueryOptions<TraceV4Response, ErrorType<RenderErrorResponseDTO>>,
	'queryKey'
> & {
	queryFn: (context: { signal: AbortSignal }) => Promise<TraceV4Response>;
} {
	return {
		queryFn: ({ signal }) => getTraceV4(props, signal),
		queryKey: [
			REACT_QUERY_KEY.GET_TRACE_V4_WATERFALL,
			props.traceId,
			props.selectedSpanId,
			props.isSelectedSpanIDUnCollapsed,
		],
	};
}
