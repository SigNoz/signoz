/**
 * ! Do not edit manually
 * * The file has been auto-generated using Orval for SigNoz
 * * regenerate with 'pnpm generate:api'
 * SigNoz
 */
import { useMutation, useQuery } from 'react-query';
import type {
	InvalidateOptions,
	MutationFunction,
	QueryClient,
	QueryFunction,
	QueryKey,
	UseMutationOptions,
	UseMutationResult,
	UseQueryOptions,
	UseQueryResult,
} from 'react-query';

import type {
	CreateLogPipeline201,
	DeleteLogPipelineParams,
	DeleteLogPipelinePathParameters,
	GetLogPipeline200,
	GetLogPipelinePathParameters,
	ListLogPipelines200,
	ListLogPipelinesParams,
	LogpipelinetypesPatchableLogPipelineDTO,
	LogpipelinetypesPostableLogPipelineDTO,
	LogpipelinetypesUpdatableLogPipelineDTO,
	LogpipelinetypesUpdatableLogPipelineOrderDTO,
	PatchLogPipeline200,
	PatchLogPipelinePathParameters,
	RenderErrorResponseDTO,
	UpdateLogPipeline200,
	UpdateLogPipelinePathParameters,
} from '../sigNoz.schemas';

import { GeneratedAPIInstance } from '../../../generatedAPIInstance';
import type { ErrorType, BodyType } from '../../../generatedAPIInstance';

const withQueryKey = <T extends object, K>(
	query: T,
	queryKey: K,
): T & { queryKey: K } => {
	const result = { queryKey } as T & { queryKey: K };
	for (const key of Object.keys(query)) {
		// The explicit queryKey always wins, matching the previous
		// `{ ...query, queryKey }` spread where it was set last.
		if (key === 'queryKey') {
			continue;
		}
		Object.defineProperty(result, key, {
			enumerable: true,
			configurable: true,
			get: () => (query as Record<string, unknown>)[key],
		});
	}
	return result;
};

/**
 * Returns the pipelines in the order they run, and whether the connected collectors run them. Deleted pipelines are returned only with state=deleted.
 * @summary List log pipelines
 */
export const listLogPipelines = (
	params?: ListLogPipelinesParams,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<ListLogPipelines200>({
		url: `/api/v2/log_pipelines`,
		method: 'GET',
		params,
		signal,
	});
};

export const getListLogPipelinesQueryKey = (
	params?: ListLogPipelinesParams,
) => {
	return [`/api/v2/log_pipelines`, ...(params ? [params] : [])] as const;
};

export const getListLogPipelinesQueryOptions = <
	TData = Awaited<ReturnType<typeof listLogPipelines>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListLogPipelinesParams,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof listLogPipelines>>,
			TError,
			TData
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey = queryOptions?.queryKey ?? getListLogPipelinesQueryKey(params);

	const queryFn: QueryFunction<Awaited<ReturnType<typeof listLogPipelines>>> = ({
		signal,
	}) => listLogPipelines(params, signal);

	return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
		Awaited<ReturnType<typeof listLogPipelines>>,
		TError,
		TData
	> & { queryKey: QueryKey };
};

export type ListLogPipelinesQueryResult = NonNullable<
	Awaited<ReturnType<typeof listLogPipelines>>
>;
export type ListLogPipelinesQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * @summary List log pipelines
 */

export function useListLogPipelines<
	TData = Awaited<ReturnType<typeof listLogPipelines>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListLogPipelinesParams,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof listLogPipelines>>,
			TError,
			TData
		>;
	},
): UseQueryResult<TData, TError> & { queryKey: QueryKey } {
	const queryOptions = getListLogPipelinesQueryOptions(params, options);

	const query = useQuery(queryOptions) as UseQueryResult<TData, TError> & {
		queryKey: QueryKey;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary List log pipelines
 */
export const invalidateListLogPipelines = async (
	queryClient: QueryClient,
	params?: ListLogPipelinesParams,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getListLogPipelinesQueryKey(params) },
		options,
	);

	return queryClient;
};

/**
 * Creates a pipeline. It is always created as disabled, so it does not reach collectors until its state is set to enabled.
 * @summary Create log pipeline
 */
export const createLogPipeline = (
	logpipelinetypesPostableLogPipelineDTO?: BodyType<LogpipelinetypesPostableLogPipelineDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<CreateLogPipeline201>({
		url: `/api/v2/log_pipelines`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: logpipelinetypesPostableLogPipelineDTO,
		signal,
	});
};

export const getCreateLogPipelineMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createLogPipeline>>,
		TError,
		{ data?: BodyType<LogpipelinetypesPostableLogPipelineDTO> },
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof createLogPipeline>>,
	TError,
	{ data?: BodyType<LogpipelinetypesPostableLogPipelineDTO> },
	TContext
> => {
	const mutationKey = ['createLogPipeline'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof createLogPipeline>>,
		{ data?: BodyType<LogpipelinetypesPostableLogPipelineDTO> }
	> = (props) => {
		const { data } = props ?? {};

		return createLogPipeline(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type CreateLogPipelineMutationResult = NonNullable<
	Awaited<ReturnType<typeof createLogPipeline>>
>;
export type CreateLogPipelineMutationBody =
	| BodyType<LogpipelinetypesPostableLogPipelineDTO>
	| undefined;
export type CreateLogPipelineMutationError = ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Create log pipeline
 */
export const useCreateLogPipeline = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createLogPipeline>>,
		TError,
		{ data?: BodyType<LogpipelinetypesPostableLogPipelineDTO> },
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof createLogPipeline>>,
	TError,
	{ data?: BodyType<LogpipelinetypesPostableLogPipelineDTO> },
	TContext
> => {
	return useMutation(getCreateLogPipelineMutationOptions(options));
};
/**
 * Moves a pipeline to the deleted state. Set its state to disabled to restore it.
 * @summary Delete log pipeline
 */
export const deleteLogPipeline = (
	{ id }: DeleteLogPipelinePathParameters,
	params: DeleteLogPipelineParams,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<void>({
		url: `/api/v2/log_pipelines/${id}`,
		method: 'DELETE',
		params,
		signal,
	});
};

export const getDeleteLogPipelineMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof deleteLogPipeline>>,
		TError,
		{
			pathParams: DeleteLogPipelinePathParameters;
			params: DeleteLogPipelineParams;
		},
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof deleteLogPipeline>>,
	TError,
	{
		pathParams: DeleteLogPipelinePathParameters;
		params: DeleteLogPipelineParams;
	},
	TContext
> => {
	const mutationKey = ['deleteLogPipeline'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof deleteLogPipeline>>,
		{
			pathParams: DeleteLogPipelinePathParameters;
			params: DeleteLogPipelineParams;
		}
	> = (props) => {
		const { pathParams, params } = props ?? {};

		return deleteLogPipeline(pathParams, params);
	};

	return { mutationFn, ...mutationOptions };
};

export type DeleteLogPipelineMutationResult = NonNullable<
	Awaited<ReturnType<typeof deleteLogPipeline>>
>;

export type DeleteLogPipelineMutationError = ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Delete log pipeline
 */
export const useDeleteLogPipeline = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof deleteLogPipeline>>,
		TError,
		{
			pathParams: DeleteLogPipelinePathParameters;
			params: DeleteLogPipelineParams;
		},
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof deleteLogPipeline>>,
	TError,
	{
		pathParams: DeleteLogPipelinePathParameters;
		params: DeleteLogPipelineParams;
	},
	TContext
> => {
	return useMutation(getDeleteLogPipelineMutationOptions(options));
};
/**
 * Returns one pipeline by id.
 * @summary Get log pipeline
 */
export const getLogPipeline = (
	{ id }: GetLogPipelinePathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<GetLogPipeline200>({
		url: `/api/v2/log_pipelines/${id}`,
		method: 'GET',
		signal,
	});
};

export const getGetLogPipelineQueryKey = ({
	id,
}: GetLogPipelinePathParameters) => {
	return [`/api/v2/log_pipelines/${id}`] as const;
};

export const getGetLogPipelineQueryOptions = <
	TData = Awaited<ReturnType<typeof getLogPipeline>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ id }: GetLogPipelinePathParameters,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof getLogPipeline>>,
			TError,
			TData
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey = queryOptions?.queryKey ?? getGetLogPipelineQueryKey({ id });

	const queryFn: QueryFunction<Awaited<ReturnType<typeof getLogPipeline>>> = ({
		signal,
	}) => getLogPipeline({ id }, signal);

	return {
		queryKey,
		queryFn,
		enabled: id !== null && id !== undefined,
		...queryOptions,
	} as UseQueryOptions<
		Awaited<ReturnType<typeof getLogPipeline>>,
		TError,
		TData
	> & { queryKey: QueryKey };
};

export type GetLogPipelineQueryResult = NonNullable<
	Awaited<ReturnType<typeof getLogPipeline>>
>;
export type GetLogPipelineQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Get log pipeline
 */

export function useGetLogPipeline<
	TData = Awaited<ReturnType<typeof getLogPipeline>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ id }: GetLogPipelinePathParameters,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof getLogPipeline>>,
			TError,
			TData
		>;
	},
): UseQueryResult<TData, TError> & { queryKey: QueryKey } {
	const queryOptions = getGetLogPipelineQueryOptions({ id }, options);

	const query = useQuery(queryOptions) as UseQueryResult<TData, TError> & {
		queryKey: QueryKey;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Get log pipeline
 */
export const invalidateGetLogPipeline = async (
	queryClient: QueryClient,
	{ id }: GetLogPipelinePathParameters,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getGetLogPipelineQueryKey({ id }) },
		options,
	);

	return queryClient;
};

/**
 * Enables or disables a pipeline, or restores a deleted one, without sending the rest of it. The change reaches collectors at the next sync.
 * @summary Patch log pipeline
 */
export const patchLogPipeline = (
	{ id }: PatchLogPipelinePathParameters,
	logpipelinetypesPatchableLogPipelineDTO?: BodyType<LogpipelinetypesPatchableLogPipelineDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<PatchLogPipeline200>({
		url: `/api/v2/log_pipelines/${id}`,
		method: 'PATCH',
		headers: { 'Content-Type': 'application/json' },
		data: logpipelinetypesPatchableLogPipelineDTO,
		signal,
	});
};

export const getPatchLogPipelineMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof patchLogPipeline>>,
		TError,
		{
			pathParams: PatchLogPipelinePathParameters;
			data?: BodyType<LogpipelinetypesPatchableLogPipelineDTO>;
		},
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof patchLogPipeline>>,
	TError,
	{
		pathParams: PatchLogPipelinePathParameters;
		data?: BodyType<LogpipelinetypesPatchableLogPipelineDTO>;
	},
	TContext
> => {
	const mutationKey = ['patchLogPipeline'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof patchLogPipeline>>,
		{
			pathParams: PatchLogPipelinePathParameters;
			data?: BodyType<LogpipelinetypesPatchableLogPipelineDTO>;
		}
	> = (props) => {
		const { pathParams, data } = props ?? {};

		return patchLogPipeline(pathParams, data);
	};

	return { mutationFn, ...mutationOptions };
};

export type PatchLogPipelineMutationResult = NonNullable<
	Awaited<ReturnType<typeof patchLogPipeline>>
>;
export type PatchLogPipelineMutationBody =
	| BodyType<LogpipelinetypesPatchableLogPipelineDTO>
	| undefined;
export type PatchLogPipelineMutationError = ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Patch log pipeline
 */
export const usePatchLogPipeline = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof patchLogPipeline>>,
		TError,
		{
			pathParams: PatchLogPipelinePathParameters;
			data?: BodyType<LogpipelinetypesPatchableLogPipelineDTO>;
		},
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof patchLogPipeline>>,
	TError,
	{
		pathParams: PatchLogPipelinePathParameters;
		data?: BodyType<LogpipelinetypesPatchableLogPipelineDTO>;
	},
	TContext
> => {
	return useMutation(getPatchLogPipelineMutationOptions(options));
};
/**
 * Replaces the display name, filter and spec of a pipeline. The name and state are left as they are. If the pipeline is enabled, the change reaches collectors at the next sync.
 * @summary Update log pipeline
 */
export const updateLogPipeline = (
	{ id }: UpdateLogPipelinePathParameters,
	logpipelinetypesUpdatableLogPipelineDTO?: BodyType<LogpipelinetypesUpdatableLogPipelineDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<UpdateLogPipeline200>({
		url: `/api/v2/log_pipelines/${id}`,
		method: 'PUT',
		headers: { 'Content-Type': 'application/json' },
		data: logpipelinetypesUpdatableLogPipelineDTO,
		signal,
	});
};

export const getUpdateLogPipelineMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof updateLogPipeline>>,
		TError,
		{
			pathParams: UpdateLogPipelinePathParameters;
			data?: BodyType<LogpipelinetypesUpdatableLogPipelineDTO>;
		},
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof updateLogPipeline>>,
	TError,
	{
		pathParams: UpdateLogPipelinePathParameters;
		data?: BodyType<LogpipelinetypesUpdatableLogPipelineDTO>;
	},
	TContext
> => {
	const mutationKey = ['updateLogPipeline'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof updateLogPipeline>>,
		{
			pathParams: UpdateLogPipelinePathParameters;
			data?: BodyType<LogpipelinetypesUpdatableLogPipelineDTO>;
		}
	> = (props) => {
		const { pathParams, data } = props ?? {};

		return updateLogPipeline(pathParams, data);
	};

	return { mutationFn, ...mutationOptions };
};

export type UpdateLogPipelineMutationResult = NonNullable<
	Awaited<ReturnType<typeof updateLogPipeline>>
>;
export type UpdateLogPipelineMutationBody =
	| BodyType<LogpipelinetypesUpdatableLogPipelineDTO>
	| undefined;
export type UpdateLogPipelineMutationError = ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Update log pipeline
 */
export const useUpdateLogPipeline = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof updateLogPipeline>>,
		TError,
		{
			pathParams: UpdateLogPipelinePathParameters;
			data?: BodyType<LogpipelinetypesUpdatableLogPipelineDTO>;
		},
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof updateLogPipeline>>,
	TError,
	{
		pathParams: UpdateLogPipelinePathParameters;
		data?: BodyType<LogpipelinetypesUpdatableLogPipelineDTO>;
	},
	TContext
> => {
	return useMutation(getUpdateLogPipelineMutationOptions(options));
};
/**
 * Sets the order the pipelines run in. ids must list every pipeline that is not deleted. The new order reaches collectors at the next sync.
 * @summary Reorder log pipelines
 */
export const updateLogPipelinesOrder = (
	logpipelinetypesUpdatableLogPipelineOrderDTO?: BodyType<LogpipelinetypesUpdatableLogPipelineOrderDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<void>({
		url: `/api/v2/log_pipelines/order`,
		method: 'PUT',
		headers: { 'Content-Type': 'application/json' },
		data: logpipelinetypesUpdatableLogPipelineOrderDTO,
		signal,
	});
};

export const getUpdateLogPipelinesOrderMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof updateLogPipelinesOrder>>,
		TError,
		{ data?: BodyType<LogpipelinetypesUpdatableLogPipelineOrderDTO> },
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof updateLogPipelinesOrder>>,
	TError,
	{ data?: BodyType<LogpipelinetypesUpdatableLogPipelineOrderDTO> },
	TContext
> => {
	const mutationKey = ['updateLogPipelinesOrder'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof updateLogPipelinesOrder>>,
		{ data?: BodyType<LogpipelinetypesUpdatableLogPipelineOrderDTO> }
	> = (props) => {
		const { data } = props ?? {};

		return updateLogPipelinesOrder(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type UpdateLogPipelinesOrderMutationResult = NonNullable<
	Awaited<ReturnType<typeof updateLogPipelinesOrder>>
>;
export type UpdateLogPipelinesOrderMutationBody =
	| BodyType<LogpipelinetypesUpdatableLogPipelineOrderDTO>
	| undefined;
export type UpdateLogPipelinesOrderMutationError =
	ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Reorder log pipelines
 */
export const useUpdateLogPipelinesOrder = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof updateLogPipelinesOrder>>,
		TError,
		{ data?: BodyType<LogpipelinetypesUpdatableLogPipelineOrderDTO> },
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof updateLogPipelinesOrder>>,
	TError,
	{ data?: BodyType<LogpipelinetypesUpdatableLogPipelineOrderDTO> },
	TContext
> => {
	return useMutation(getUpdateLogPipelinesOrderMutationOptions(options));
};
