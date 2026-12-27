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
	ListOverlays200,
	OverlaytypesPostableOverlaysDTO,
	RenderErrorResponseDTO,
} from '../sigNoz.schemas';

import { GeneratedAPIInstance } from '../../../generatedAPIInstance';
import type { ErrorType, BodyType } from '../../../generatedAPIInstance';

/**
 * Returns the changes of a kind in a time range, to draw on a chart. It takes the same filter as the changes list and has no paging.
 * @summary List overlays
 */
export const listOverlays = (
	overlaytypesPostableOverlaysDTO?: BodyType<OverlaytypesPostableOverlaysDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<ListOverlays200>({
		url: `/api/v1/overlays`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: overlaytypesPostableOverlaysDTO,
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
		{ data?: BodyType<OverlaytypesPostableOverlaysDTO> },
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof listOverlays>>,
	TError,
	{ data?: BodyType<OverlaytypesPostableOverlaysDTO> },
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
		{ data?: BodyType<OverlaytypesPostableOverlaysDTO> }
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
	| BodyType<OverlaytypesPostableOverlaysDTO>
	| undefined;
export type ListOverlaysMutationError = ErrorType<RenderErrorResponseDTO>;

/**
 * @summary List overlays
 */
export const useListOverlays = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof listOverlays>>,
		TError,
		{ data?: BodyType<OverlaytypesPostableOverlaysDTO> },
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof listOverlays>>,
	TError,
	{ data?: BodyType<OverlaytypesPostableOverlaysDTO> },
	TContext
> => {
	return useMutation(getListOverlaysMutationOptions(options));
};
