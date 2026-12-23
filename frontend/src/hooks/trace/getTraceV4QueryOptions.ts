import type { UseQueryOptions } from 'react-query';
import type { RenderErrorResponseDTO } from 'api/generated/services/sigNoz.schemas';
import type { ErrorType } from 'api/generatedAPIInstance';
import getTraceV4 from 'api/trace/getTraceV4';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import type { ErrorResponse, SuccessResponse } from 'types/api';
import type {
	GetTraceV4PayloadProps,
	GetTraceV4SuccessResponse,
} from 'types/api/trace/getTraceV3';

const TRACE_STALE_TIME_MS = 10_000;

export function getTraceV4QueryOptions(
	props: GetTraceV4PayloadProps,
): UseQueryOptions<
	SuccessResponse<GetTraceV4SuccessResponse> | ErrorResponse,
	ErrorType<RenderErrorResponseDTO>
> {
	return {
		queryFn: () => getTraceV4(props),
		queryKey: [
			REACT_QUERY_KEY.GET_TRACE_V4_WATERFALL,
			props.traceId,
			props.selectedSpanId,
			props.isSelectedSpanIDUnCollapsed,
		],
		// A trace loaded on row hover opens without a second request.
		staleTime: TRACE_STALE_TIME_MS,
	};
}
