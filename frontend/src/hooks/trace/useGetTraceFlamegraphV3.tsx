import { getFlamegraph } from 'api/generated/services/tracedetail';
import {
	SpantypesGettableFlamegraphTraceDTO,
	TelemetrytypesTelemetryFieldKeyDTO,
} from 'api/generated/services/sigNoz.schemas';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import {
	keepPreviousData,
	useQuery,
	UseQueryResult,
} from '@tanstack/react-query';
import { TelemetryFieldKey } from 'types/api/v5/queryRange';

import { useTraceQueryStaleTime } from './useTraceQueryStaleTime';

export interface GetTraceFlamegraphV3Props {
	traceId: string;
	selectedSpanId?: string;
	selectFields?: TelemetryFieldKey[];
	enabled?: boolean;
	/** Serve a settled trace from the cache for 5 minutes. The explorer's span drawer turns it on; the trace page refetches on every open. */
	isCacheEnabled?: boolean;
}

const useGetTraceFlamegraphV3 = (
	props: GetTraceFlamegraphV3Props,
): UseQueryResult<SpantypesGettableFlamegraphTraceDTO, unknown> => {
	const queryKey = [
		REACT_QUERY_KEY.GET_TRACE_V3_FLAMEGRAPH,
		props.traceId,
		props.selectedSpanId,
		props.selectFields,
	];
	const staleTime = useTraceQueryStaleTime(
		props.traceId,
		queryKey,
		props.isCacheEnabled ?? false,
	);
	return useQuery({
		queryFn: ({ signal }) =>
			getFlamegraph(
				{ traceID: props.traceId },
				{
					selectedSpanId: props.selectedSpanId,
					// v5 TelemetryFieldKey and the generated DTO are runtime-identical; only
					// the literal-union vs enum nominal types differ
					selectFields: props.selectFields as TelemetrytypesTelemetryFieldKeyDTO[],
				},
				signal,
			).then((res) => res.data),
		queryKey,
		enabled: props.enabled,
		placeholderData: keepPreviousData,
		refetchOnWindowFocus: false,
		staleTime,
	});
};

export default useGetTraceFlamegraphV3;
