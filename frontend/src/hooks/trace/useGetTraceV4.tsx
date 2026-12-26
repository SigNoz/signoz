import {
	keepPreviousData,
	useQuery,
	useQueryClient,
	UseQueryResult,
} from '@tanstack/react-query';
import type { RenderErrorResponseDTO } from 'api/generated/services/sigNoz.schemas';
import type { ErrorType } from 'api/generatedAPIInstance';
import { GetTraceV4PayloadProps } from 'types/api/trace/getTraceV3';

import {
	getTraceV4QueryOptions,
	TRACE_PREFETCH_STALE_TIME_MS,
} from './getTraceV4QueryOptions';
import { TraceV4Response } from './types';
import { useTraceQueryStaleTime } from './useTraceQueryStaleTime';
import { isCompleteTrace } from './utils';

type UseGetTraceV4Options = {
	/** Defaults to true; the query also needs a trace id. */
	enabled?: boolean;
	/** Serve a settled trace from the cache for 5 minutes. The explorer's span drawer turns it on; the trace page refetches on every open, except for a trace its row just prefetched. */
	isCacheEnabled?: boolean;
};

const useGetTraceV4 = (
	props: GetTraceV4PayloadProps,
	{ enabled = true, isCacheEnabled = false }: UseGetTraceV4Options = {},
): UseTraceV4 => {
	const queryClient = useQueryClient();
	const { queryKey, queryFn } = getTraceV4QueryOptions(props);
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
	const cachedStaleTime = isCachedTraceComplete ? traceStaleTime : 0;
	// The prefetch asks for no uncollapsed spans, so only such a request can reuse it.
	const isPrefetchable = !isCacheEnabled && props.uncollapsedSpans.length === 0;
	return useQuery({
		queryFn,
		queryKey,
		enabled: enabled && !!props.traceId,
		placeholderData: keepPreviousData,
		refetchOnWindowFocus: false,
		staleTime: isPrefetchable ? TRACE_PREFETCH_STALE_TIME_MS : cachedStaleTime,
	});
};

type UseTraceV4 = UseQueryResult<
	TraceV4Response,
	ErrorType<RenderErrorResponseDTO>
>;

export default useGetTraceV4;
