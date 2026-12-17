/**
 * ! Do not edit manually
 * * The file has been auto-generated using Orval for SigNoz
 * * regenerate with 'pnpm generate:api'
 * SigNoz
 */
import { useMutation } from 'react-query';
import type {
	MutationFunction,
	UseMutationOptions,
	UseMutationResult,
} from 'react-query';

import type {
	ChangestypesPostableOverlaysDTO,
	ListOverlays200,
	RenderErrorResponseDTO,
} from '../sigNoz.schemas';

import { GeneratedAPIInstance } from '../../../generatedAPIInstance';
import type { ErrorType, BodyType } from '../../../generatedAPIInstance';

/**
 * Returns the same deployment markers as /api/v1/changes, for drawing chart overlays. It accepts the same kind, time range, signals and resource-attribute filter, but rejects orderBy and offset; the required limit still bounds the returned records. Records merge by (service, environment, version) across signals with the earliest first seen winning; total counts every match before the limit, and historyAvailableFrom is the earliest time the result can be trusted across the requested signals.
 * @summary List change overlays
 */
export const listOverlays = (
	changestypesPostableOverlaysDTO?: BodyType<ChangestypesPostableOverlaysDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<ListOverlays200>({
		url: `/api/v1/overlays`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: changestypesPostableOverlaysDTO,
		signal,
	});
};

export const getListOverlaysMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof listOverlays>>,
		TError,
		{ data?: BodyType<ChangestypesPostableOverlaysDTO> },
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof listOverlays>>,
	TError,
	{ data?: BodyType<ChangestypesPostableOverlaysDTO> },
	TContext
> => {
	const mutationKey = ['listOverlays'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof listOverlays>>,
		{ data?: BodyType<ChangestypesPostableOverlaysDTO> }
	> = (props) => {
		const { data } = props ?? {};

		return listOverlays(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type ListOverlaysMutationResult = NonNullable<
	Awaited<ReturnType<typeof listOverlays>>
>;
export type ListOverlaysMutationBody =
	| BodyType<ChangestypesPostableOverlaysDTO>
	| undefined;
export type ListOverlaysMutationError = ErrorType<RenderErrorResponseDTO>;

/**
 * @summary List change overlays
 */
export const useListOverlays = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof listOverlays>>,
		TError,
		{ data?: BodyType<ChangestypesPostableOverlaysDTO> },
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof listOverlays>>,
	TError,
	{ data?: BodyType<ChangestypesPostableOverlaysDTO> },
	TContext
> => {
	return useMutation(getListOverlaysMutationOptions(options));
};
