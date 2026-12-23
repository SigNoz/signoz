import { useQuery, UseQueryResult } from 'react-query';
import type { RenderErrorResponseDTO } from 'api/generated/services/sigNoz.schemas';
import type { ErrorType } from 'api/generatedAPIInstance';
import { ErrorResponse, SuccessResponse } from 'types/api';
import {
	GetTraceV4PayloadProps,
	GetTraceV4SuccessResponse,
} from 'types/api/trace/getTraceV3';

import { getTraceV4QueryOptions } from './getTraceV4QueryOptions';

const useGetTraceV4 = (props: GetTraceV4PayloadProps): UseTraceV4 =>
	useQuery({
		...getTraceV4QueryOptions(props),
		enabled: !!props.traceId,
		keepPreviousData: true,
		refetchOnWindowFocus: false,
	});

type UseTraceV4 = UseQueryResult<
	SuccessResponse<GetTraceV4SuccessResponse> | ErrorResponse,
	ErrorType<RenderErrorResponseDTO>
>;

export default useGetTraceV4;
