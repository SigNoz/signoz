import { useGetTraceSummary } from 'api/generated/services/tracedetail';
import type { SpantypesGettableTraceSummaryDTO } from 'api/generated/services/sigNoz.schemas';
import { useTraceQueryStaleTime } from 'hooks/trace/useTraceQueryStaleTime';

interface UseTraceSummaryResult {
	data: SpantypesGettableTraceSummaryDTO | undefined;
	isLoading: boolean;
}

export function useTraceSummary(traceId: string): UseTraceSummaryResult {
	const staleTime = useTraceQueryStaleTime(traceId);
	const { data, isLoading } = useGetTraceSummary(
		{ traceID: traceId },
		{ query: { enabled: !!traceId, keepPreviousData: true, staleTime } },
	);

	return { data: data?.data, isLoading };
}
