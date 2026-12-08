import {
	QueryClient,
	useQuery,
	useQueryClient,
	UseQueryResult,
} from 'react-query';
import type { RenderErrorResponseDTO } from 'api/generated/services/sigNoz.schemas';
import type { ErrorType } from 'api/generatedAPIInstance';
import getTraceV4 from 'api/trace/getTraceV4';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import { ErrorResponse, SuccessResponse } from 'types/api';
import {
	GetTraceV4PayloadProps,
	GetTraceV4SuccessResponse,
} from 'types/api/trace/getTraceV3';

import { useTraceQueryStaleTime } from './useTraceQueryStaleTime';

type UseGetTraceV4Options = {
	/** Defaults to true; the query also needs a trace id. */
	enabled?: boolean;
};

const useGetTraceV4 = (
	props: GetTraceV4PayloadProps,
	{ enabled = true }: UseGetTraceV4Options = {},
): UseTraceV4 => {
	const traceStaleTime = useTraceQueryStaleTime(props.traceId);
	const queryClient = useQueryClient();
	const queryKey = [
		REACT_QUERY_KEY.GET_TRACE_V4_WATERFALL,
		props.traceId,
		props.selectedSpanId,
		props.isSelectedSpanIDUnCollapsed,
	];
	// A windowed response depends on `uncollapsedSpans`, which the key leaves out: each
	// response's list feeds the next request, so keying on it would fetch twice.
	const isCachedTraceComplete = isCompleteTrace(
		queryClient.getQueryData<UseTraceV4['data']>(queryKey),
	);
	return useQuery({
		queryFn: ({ signal }) => getTraceV4(props, signal),
		queryKey,
		enabled: enabled && !!props.traceId,
		keepPreviousData: true,
		refetchOnWindowFocus: false,
		staleTime: isCachedTraceComplete ? traceStaleTime : 0,
	});
};

const isCompleteTrace = (data: UseTraceV4['data']): boolean => {
	const totalSpansCount = data?.payload?.totalSpansCount ?? 0;
	return (
		totalSpansCount > 0 && totalSpansCount <= (data?.payload?.spans.length ?? 0)
	);
};

/** The key params of a cached waterfall that holds every span of the trace. */
export const findCompleteWaterfallParams = (
	queryClient: QueryClient,
	traceId: string,
): Omit<GetTraceV4PayloadProps, 'traceId' | 'limit'> | undefined => {
	const complete = queryClient
		.getQueriesData<UseTraceV4['data']>([
			REACT_QUERY_KEY.GET_TRACE_V4_WATERFALL,
			traceId,
		])
		.find(([, data]) => isCompleteTrace(data));
	if (!complete) {
		return undefined;
	}
	const [, , selectedSpanId, isSelectedSpanIDUnCollapsed] = complete[0];
	return {
		selectedSpanId: String(selectedSpanId),
		isSelectedSpanIDUnCollapsed: isSelectedSpanIDUnCollapsed === true,
		uncollapsedSpans: [],
	};
};

type UseTraceV4 = UseQueryResult<
	SuccessResponse<GetTraceV4SuccessResponse> | ErrorResponse,
	ErrorType<RenderErrorResponseDTO>
>;

export default useGetTraceV4;
