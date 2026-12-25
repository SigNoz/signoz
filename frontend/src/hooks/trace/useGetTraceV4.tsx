import {
	keepPreviousData,
	useQuery,
	useQueryClient,
	UseQueryResult,
} from '@tanstack/react-query';
import type { RenderErrorResponseDTO } from 'api/generated/services/sigNoz.schemas';
import type { ErrorType } from 'api/generatedAPIInstance';
import getTraceV4 from 'api/trace/getTraceV4';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import { GetTraceV4PayloadProps } from 'types/api/trace/getTraceV3';

import { TraceV4Response } from './types';
import { useTraceQueryStaleTime } from './useTraceQueryStaleTime';
import { isCompleteTrace } from './utils';

type UseGetTraceV4Options = {
	/** Defaults to true; the query also needs a trace id. */
	enabled?: boolean;
	/** Serve a settled trace from the cache for 5 minutes. The explorer's span drawer turns it on; the trace page refetches on every open. */
	isCacheEnabled?: boolean;
};

const useGetTraceV4 = (
	props: GetTraceV4PayloadProps,
	{ enabled = true, isCacheEnabled = false }: UseGetTraceV4Options = {},
): UseTraceV4 => {
	const queryClient = useQueryClient();
	const queryKey = [
		REACT_QUERY_KEY.GET_TRACE_V4_WATERFALL,
		props.traceId,
		props.selectedSpanId,
		props.isSelectedSpanIDUnCollapsed,
	];
	const traceStaleTime = useTraceQueryStaleTime(
		props.traceId,
		queryKey,
		isCacheEnabled,
	);
	// Only a complete waterfall is served from the cache. A windowed one depends on
	// `uncollapsedSpans`, which the key leaves out: each response's list feeds the next
	// request, so keying on it would fetch twice.
	const isCachedTraceComplete = isCompleteTrace(
		queryClient.getQueryData<UseTraceV4['data']>(queryKey),
	);
	return useQuery({
		queryFn: ({ signal }) => getTraceV4(props, signal),
		queryKey,
		enabled: enabled && !!props.traceId,
		placeholderData: keepPreviousData,
		refetchOnWindowFocus: false,
		staleTime: isCachedTraceComplete ? traceStaleTime : 0,
	});
};

type UseTraceV4 = UseQueryResult<
	TraceV4Response,
	ErrorType<RenderErrorResponseDTO>
>;

export default useGetTraceV4;
