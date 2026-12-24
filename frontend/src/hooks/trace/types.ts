import { ErrorResponse, SuccessResponse } from 'types/api';
import { GetTraceV4SuccessResponse } from 'types/api/trace/getTraceV3';

export type TraceV4Response =
	| SuccessResponse<GetTraceV4SuccessResponse>
	| ErrorResponse;
