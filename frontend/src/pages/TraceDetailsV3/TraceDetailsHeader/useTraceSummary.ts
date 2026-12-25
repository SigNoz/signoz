import { keepPreviousData } from '@tanstack/react-query';
import {
	getGetTraceSummaryQueryKey,
	useGetTraceSummary,
} from 'api/generated/services/tracedetail';
import type { SpantypesGettableTraceSummaryDTO } from 'api/generated/services/sigNoz.schemas';
import { useTraceQueryStaleTime } from 'hooks/trace/useTraceQueryStaleTime';
import { StatusCodes } from 'http-status-codes';

interface UseTraceSummaryOptions {
	/** Show the last trace's summary while the next one loads. Defaults to true. */
	keepPreviousData?: boolean;
	retry?: boolean;
	/** Serve a settled trace from the cache for 5 minutes. The explorer's span drawer turns it on; the trace page refetches on every open. */
	isCacheEnabled?: boolean;
}

interface UseTraceSummaryResult {
	data: SpantypesGettableTraceSummaryDTO | undefined;
	isLoading: boolean;
	/** The trace views read the same summary table, so they 404 too. */
	isNotFound: boolean;
}

export function useTraceSummary(
	traceId: string,
	{
		keepPreviousData: isPreviousKept = true,
		retry,
		isCacheEnabled = false,
	}: UseTraceSummaryOptions = {},
): UseTraceSummaryResult {
	const staleTime = useTraceQueryStaleTime(
		traceId,
		getGetTraceSummaryQueryKey({ traceID: traceId }),
		isCacheEnabled,
	);
	const { data, isLoading, error } = useGetTraceSummary(
		{ traceID: traceId },
		{
			query: {
				enabled: !!traceId,
				placeholderData: isPreviousKept ? keepPreviousData : undefined,
				staleTime,
				// An own `retry: undefined` would replace the app's default, which skips 4xx.
				...(retry === undefined ? {} : { retry }),
			},
		},
	);

	return {
		data: data?.data,
		isLoading,
		isNotFound: error?.response?.status === StatusCodes.NOT_FOUND,
	};
}
