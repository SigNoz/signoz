import { useGetTraceSummary } from 'api/generated/services/tracedetail';
import type { SpantypesGettableTraceSummaryDTO } from 'api/generated/services/sigNoz.schemas';
import { useTraceQueryStaleTime } from 'hooks/trace/useTraceQueryStaleTime';
import { StatusCodes } from 'http-status-codes';

interface UseTraceSummaryOptions {
	/** Show the last trace's summary while the next one loads. Defaults to true. */
	keepPreviousData?: boolean;
	retry?: boolean;
}

interface UseTraceSummaryResult {
	data: SpantypesGettableTraceSummaryDTO | undefined;
	isLoading: boolean;
	/** The trace views read the same summary table, so they 404 too. */
	isNotFound: boolean;
}

export function useTraceSummary(
	traceId: string,
	{ keepPreviousData = true, retry }: UseTraceSummaryOptions = {},
): UseTraceSummaryResult {
	const staleTime = useTraceQueryStaleTime(traceId);
	const { data, isLoading, error } = useGetTraceSummary(
		{ traceID: traceId },
		{
			query: {
				enabled: !!traceId,
				keepPreviousData,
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
