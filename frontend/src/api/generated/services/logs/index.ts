/**
 * ! Do not edit manually
 * * The file has been auto-generated using Orval for SigNoz
 * * regenerate with 'pnpm generate:api'
 * SigNoz
 */
import { useMutation } from '@tanstack/react-query';
import type {
	MutationFunction,
	QueryClient,
	UseMutationOptions,
	UseMutationResult,
} from '@tanstack/react-query';

import type {
	HandleExportRawDataPOSTParams,
	Querybuildertypesv5QueryRangeRequestDTO,
	RenderErrorResponseDTO,
} from '../sigNoz.schemas';

import { GeneratedAPIInstance } from '../../../generatedAPIInstance';
import type { ErrorType, BodyType } from '../../../generatedAPIInstance';

/**
 * This endpoint allows exporting raw data for traces, logs, and audit logs (signal: logs, source: audit)
 * @summary Export raw data
 */
export const handleExportRawDataPOST = (
	querybuildertypesv5QueryRangeRequestDTO?: BodyType<Querybuildertypesv5QueryRangeRequestDTO>,
	params?: HandleExportRawDataPOSTParams,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<void>({
		url: `/api/v1/export_raw_data`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: querybuildertypesv5QueryRangeRequestDTO,
		params,
		signal,
	});
};

export const getHandleExportRawDataPOSTMutationKey = () =>
	['handleExportRawDataPOST'] as const;

export const getHandleExportRawDataPOSTMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof handleExportRawDataPOST>>,
		TError,
		HandleExportRawDataPOSTMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof handleExportRawDataPOST>>,
	TError,
	HandleExportRawDataPOSTMutationVariables,
	TContext
> => {
	const mutationKey = getHandleExportRawDataPOSTMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof handleExportRawDataPOST>>,
		HandleExportRawDataPOSTMutationVariables
	> = (props) => {
		const { data, params } = props ?? {};

		return handleExportRawDataPOST(data, params);
	};

	return { mutationFn, ...mutationOptions };
};

export type HandleExportRawDataPOSTMutationResult = NonNullable<
	Awaited<ReturnType<typeof handleExportRawDataPOST>>
>;
export type HandleExportRawDataPOSTMutationBody =
	| BodyType<Querybuildertypesv5QueryRangeRequestDTO>
	| undefined;
export type HandleExportRawDataPOSTMutationError =
	ErrorType<RenderErrorResponseDTO>;
export type HandleExportRawDataPOSTMutationVariables = {
	data?: BodyType<Querybuildertypesv5QueryRangeRequestDTO>;
	params?: HandleExportRawDataPOSTParams;
};

/**
 * This endpoint allows exporting raw data for traces, logs, and audit logs (signal: logs, source: audit)
 * @summary Export raw data
 */
export const useHandleExportRawDataPOST = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof handleExportRawDataPOST>>,
			TError,
			HandleExportRawDataPOSTMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof handleExportRawDataPOST>>,
	TError,
	HandleExportRawDataPOSTMutationVariables,
	TContext
> => {
	return useMutation(
		getHandleExportRawDataPOSTMutationOptions(options),
		queryClient,
	);
};
