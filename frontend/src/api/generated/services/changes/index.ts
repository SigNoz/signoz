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
	ChangestypesPostableChangesDTO,
	ListChanges200,
	RenderErrorResponseDTO,
} from '../sigNoz.schemas';

import { GeneratedAPIInstance } from '../../../generatedAPIInstance';
import type { ErrorType, BodyType } from '../../../generatedAPIInstance';

/**
 * Returns deployment markers detected at read time from the telemetry in the requested time range. A deployment is the first time a (service, environment, version) tuple was seen in traces, logs, or both when signals is omitted. Name and version come from one attribute family (service.version, aws.ecs.task.revision, or faas.version); the environment is the first non-empty of deployment.environment.name and deployment.environment. Records from both signals merge by tuple, with the earliest first seen winning. Supports an optional resource-attribute filter expression, ordering by time, and offset/limit paging. total counts every match before paging. historyAvailableFrom is the earliest time the result can be trusted across the requested signals. When a filter key has no resource attribute in a signal, that signal contributes no records and a warning names the key and the signal.
 * @summary List changes
 */
export const listChanges = (
	changestypesPostableChangesDTO?: BodyType<ChangestypesPostableChangesDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<ListChanges200>({
		url: `/api/v1/changes`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: changestypesPostableChangesDTO,
		signal,
	});
};

export const getListChangesMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof listChanges>>,
		TError,
		{ data?: BodyType<ChangestypesPostableChangesDTO> },
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof listChanges>>,
	TError,
	{ data?: BodyType<ChangestypesPostableChangesDTO> },
	TContext
> => {
	const mutationKey = ['listChanges'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof listChanges>>,
		{ data?: BodyType<ChangestypesPostableChangesDTO> }
	> = (props) => {
		const { data } = props ?? {};

		return listChanges(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type ListChangesMutationResult = NonNullable<
	Awaited<ReturnType<typeof listChanges>>
>;
export type ListChangesMutationBody =
	| BodyType<ChangestypesPostableChangesDTO>
	| undefined;
export type ListChangesMutationError = ErrorType<RenderErrorResponseDTO>;

/**
 * @summary List changes
 */
export const useListChanges = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof listChanges>>,
		TError,
		{ data?: BodyType<ChangestypesPostableChangesDTO> },
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof listChanges>>,
	TError,
	{ data?: BodyType<ChangestypesPostableChangesDTO> },
	TContext
> => {
	return useMutation(getListChangesMutationOptions(options));
};
