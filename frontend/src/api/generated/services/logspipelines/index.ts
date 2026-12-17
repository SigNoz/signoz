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
	CreateLogsPipeline201,
	DeleteLogsPipelineParams,
	DeleteLogsPipelinePathParameters,
	GetLogsPipeline200,
	GetLogsPipelinePathParameters,
	ListLogsPipelines200,
	ListLogsPipelinesParams,
	LogspipelinetypesPostablePipelineDTO,
	LogspipelinetypesUpdatablePipelineDTO,
	LogspipelinetypesUpdatablePipelineOrderDTO,
	LogspipelinetypesUpdatablePipelineStateDTO,
	RenderErrorResponseDTO,
	UpdateLogsPipeline200,
	UpdateLogsPipelinePathParameters,
	UpdateLogsPipelineState200,
	UpdateLogsPipelineStatePathParameters,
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
 * @summary List logs pipelines
 */
export const listLogsPipelines = (
	params?: ListLogsPipelinesParams,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<ListLogsPipelines200>({
		url: `/api/v2/logs/pipelines`,
		method: 'GET',
		params,
		signal,
	});
};

export const getListLogsPipelinesQueryKey = (
	params?: ListLogsPipelinesParams,
) => {
	return [`/api/v2/logs/pipelines`, ...(params ? [params] : [])] as const;
};

export const getListLogsPipelinesQueryOptions = <
	TData = Awaited<ReturnType<typeof listLogsPipelines>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListLogsPipelinesParams,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof listLogsPipelines>>,
			TError,
			TData
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey =
		queryOptions?.queryKey ?? getListLogsPipelinesQueryKey(params);

	const queryFn: QueryFunction<
		Awaited<ReturnType<typeof listLogsPipelines>>
	> = ({ signal }) => listLogsPipelines(params, signal);

	return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
		Awaited<ReturnType<typeof listLogsPipelines>>,
		TError,
		TData
	> & { queryKey: QueryKey };
};

export type ListLogsPipelinesQueryResult = NonNullable<
	Awaited<ReturnType<typeof listLogsPipelines>>
>;
export type ListLogsPipelinesQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * @summary List logs pipelines
 */

export function useListLogsPipelines<
	TData = Awaited<ReturnType<typeof listLogsPipelines>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListLogsPipelinesParams,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof listLogsPipelines>>,
			TError,
			TData
		>;
	},
): UseQueryResult<TData, TError> & { queryKey: QueryKey } {
	const queryOptions = getListLogsPipelinesQueryOptions(params, options);

	const query = useQuery(queryOptions) as UseQueryResult<TData, TError> & {
		queryKey: QueryKey;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary List logs pipelines
 */
export const invalidateListLogsPipelines = async (
	queryClient: QueryClient,
	params?: ListLogsPipelinesParams,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getListLogsPipelinesQueryKey(params) },
		options,
	);

	return queryClient;
};

/**
 * Creates a pipeline. It is always created as disabled, so it does not reach collectors until its state is set to enabled.
 * @summary Create logs pipeline
 */
export const createLogsPipeline = (
	logspipelinetypesPostablePipelineDTO?: BodyType<LogspipelinetypesPostablePipelineDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<CreateLogsPipeline201>({
		url: `/api/v2/logs/pipelines`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: logspipelinetypesPostablePipelineDTO,
		signal,
	});
};

export const getCreateLogsPipelineMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createLogsPipeline>>,
		TError,
		{ data?: BodyType<LogspipelinetypesPostablePipelineDTO> },
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof createLogsPipeline>>,
	TError,
	{ data?: BodyType<LogspipelinetypesPostablePipelineDTO> },
	TContext
> => {
	const mutationKey = ['createLogsPipeline'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof createLogsPipeline>>,
		{ data?: BodyType<LogspipelinetypesPostablePipelineDTO> }
	> = (props) => {
		const { data } = props ?? {};

		return createLogsPipeline(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type CreateLogsPipelineMutationResult = NonNullable<
	Awaited<ReturnType<typeof createLogsPipeline>>
>;
export type CreateLogsPipelineMutationBody =
	| BodyType<LogspipelinetypesPostablePipelineDTO>
	| undefined;
export type CreateLogsPipelineMutationError = ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Create logs pipeline
 */
export const useCreateLogsPipeline = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createLogsPipeline>>,
		TError,
		{ data?: BodyType<LogspipelinetypesPostablePipelineDTO> },
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof createLogsPipeline>>,
	TError,
	{ data?: BodyType<LogspipelinetypesPostablePipelineDTO> },
	TContext
> => {
	return useMutation(getCreateLogsPipelineMutationOptions(options));
};
/**
 * Moves a pipeline to the deleted state. Set its state to disabled to restore it.
 * @summary Delete logs pipeline
 */
export const deleteLogsPipeline = (
	{ name }: DeleteLogsPipelinePathParameters,
	params: DeleteLogsPipelineParams,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<void>({
		url: `/api/v2/logs/pipelines/${name}`,
		method: 'DELETE',
		params,
		signal,
	});
};

export const getDeleteLogsPipelineMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof deleteLogsPipeline>>,
		TError,
		{
			pathParams: DeleteLogsPipelinePathParameters;
			params: DeleteLogsPipelineParams;
		},
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof deleteLogsPipeline>>,
	TError,
	{
		pathParams: DeleteLogsPipelinePathParameters;
		params: DeleteLogsPipelineParams;
	},
	TContext
> => {
	const mutationKey = ['deleteLogsPipeline'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof deleteLogsPipeline>>,
		{
			pathParams: DeleteLogsPipelinePathParameters;
			params: DeleteLogsPipelineParams;
		}
	> = (props) => {
		const { pathParams, params } = props ?? {};

		return deleteLogsPipeline(pathParams, params);
	};

	return { mutationFn, ...mutationOptions };
};

export type DeleteLogsPipelineMutationResult = NonNullable<
	Awaited<ReturnType<typeof deleteLogsPipeline>>
>;

export type DeleteLogsPipelineMutationError = ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Delete logs pipeline
 */
export const useDeleteLogsPipeline = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof deleteLogsPipeline>>,
		TError,
		{
			pathParams: DeleteLogsPipelinePathParameters;
			params: DeleteLogsPipelineParams;
		},
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof deleteLogsPipeline>>,
	TError,
	{
		pathParams: DeleteLogsPipelinePathParameters;
		params: DeleteLogsPipelineParams;
	},
	TContext
> => {
	return useMutation(getDeleteLogsPipelineMutationOptions(options));
};
/**
 * Returns one pipeline by name.
 * @summary Get logs pipeline
 */
export const getLogsPipeline = (
	{ name }: GetLogsPipelinePathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<GetLogsPipeline200>({
		url: `/api/v2/logs/pipelines/${name}`,
		method: 'GET',
		signal,
	});
};

export const getGetLogsPipelineQueryKey = ({
	name,
}: GetLogsPipelinePathParameters) => {
	return [`/api/v2/logs/pipelines/${name}`] as const;
};

export const getGetLogsPipelineQueryOptions = <
	TData = Awaited<ReturnType<typeof getLogsPipeline>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ name }: GetLogsPipelinePathParameters,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof getLogsPipeline>>,
			TError,
			TData
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey =
		queryOptions?.queryKey ?? getGetLogsPipelineQueryKey({ name });

	const queryFn: QueryFunction<Awaited<ReturnType<typeof getLogsPipeline>>> = ({
		signal,
	}) => getLogsPipeline({ name }, signal);

	return {
		queryKey,
		queryFn,
		enabled: name !== null && name !== undefined,
		...queryOptions,
	} as UseQueryOptions<
		Awaited<ReturnType<typeof getLogsPipeline>>,
		TError,
		TData
	> & { queryKey: QueryKey };
};

export type GetLogsPipelineQueryResult = NonNullable<
	Awaited<ReturnType<typeof getLogsPipeline>>
>;
export type GetLogsPipelineQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Get logs pipeline
 */

export function useGetLogsPipeline<
	TData = Awaited<ReturnType<typeof getLogsPipeline>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ name }: GetLogsPipelinePathParameters,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof getLogsPipeline>>,
			TError,
			TData
		>;
	},
): UseQueryResult<TData, TError> & { queryKey: QueryKey } {
	const queryOptions = getGetLogsPipelineQueryOptions({ name }, options);

	const query = useQuery(queryOptions) as UseQueryResult<TData, TError> & {
		queryKey: QueryKey;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Get logs pipeline
 */
export const invalidateGetLogsPipeline = async (
	queryClient: QueryClient,
	{ name }: GetLogsPipelinePathParameters,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getGetLogsPipelineQueryKey({ name }) },
		options,
	);

	return queryClient;
};

/**
 * Replaces the display name, filter and spec of a pipeline. If the pipeline is enabled, the change reaches collectors at the next sync.
 * @summary Update logs pipeline
 */
export const updateLogsPipeline = (
	{ name }: UpdateLogsPipelinePathParameters,
	logspipelinetypesUpdatablePipelineDTO?: BodyType<LogspipelinetypesUpdatablePipelineDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<UpdateLogsPipeline200>({
		url: `/api/v2/logs/pipelines/${name}`,
		method: 'PUT',
		headers: { 'Content-Type': 'application/json' },
		data: logspipelinetypesUpdatablePipelineDTO,
		signal,
	});
};

export const getUpdateLogsPipelineMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof updateLogsPipeline>>,
		TError,
		{
			pathParams: UpdateLogsPipelinePathParameters;
			data?: BodyType<LogspipelinetypesUpdatablePipelineDTO>;
		},
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof updateLogsPipeline>>,
	TError,
	{
		pathParams: UpdateLogsPipelinePathParameters;
		data?: BodyType<LogspipelinetypesUpdatablePipelineDTO>;
	},
	TContext
> => {
	const mutationKey = ['updateLogsPipeline'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof updateLogsPipeline>>,
		{
			pathParams: UpdateLogsPipelinePathParameters;
			data?: BodyType<LogspipelinetypesUpdatablePipelineDTO>;
		}
	> = (props) => {
		const { pathParams, data } = props ?? {};

		return updateLogsPipeline(pathParams, data);
	};

	return { mutationFn, ...mutationOptions };
};

export type UpdateLogsPipelineMutationResult = NonNullable<
	Awaited<ReturnType<typeof updateLogsPipeline>>
>;
export type UpdateLogsPipelineMutationBody =
	| BodyType<LogspipelinetypesUpdatablePipelineDTO>
	| undefined;
export type UpdateLogsPipelineMutationError = ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Update logs pipeline
 */
export const useUpdateLogsPipeline = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof updateLogsPipeline>>,
		TError,
		{
			pathParams: UpdateLogsPipelinePathParameters;
			data?: BodyType<LogspipelinetypesUpdatablePipelineDTO>;
		},
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof updateLogsPipeline>>,
	TError,
	{
		pathParams: UpdateLogsPipelinePathParameters;
		data?: BodyType<LogspipelinetypesUpdatablePipelineDTO>;
	},
	TContext
> => {
	return useMutation(getUpdateLogsPipelineMutationOptions(options));
};
/**
 * Enables, disables, deletes or restores a pipeline. The change reaches collectors at the next sync.
 * @summary Update logs pipeline state
 */
export const updateLogsPipelineState = (
	{ name }: UpdateLogsPipelineStatePathParameters,
	logspipelinetypesUpdatablePipelineStateDTO?: BodyType<LogspipelinetypesUpdatablePipelineStateDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<UpdateLogsPipelineState200>({
		url: `/api/v2/logs/pipelines/${name}/state`,
		method: 'PUT',
		headers: { 'Content-Type': 'application/json' },
		data: logspipelinetypesUpdatablePipelineStateDTO,
		signal,
	});
};

export const getUpdateLogsPipelineStateMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof updateLogsPipelineState>>,
		TError,
		{
			pathParams: UpdateLogsPipelineStatePathParameters;
			data?: BodyType<LogspipelinetypesUpdatablePipelineStateDTO>;
		},
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof updateLogsPipelineState>>,
	TError,
	{
		pathParams: UpdateLogsPipelineStatePathParameters;
		data?: BodyType<LogspipelinetypesUpdatablePipelineStateDTO>;
	},
	TContext
> => {
	const mutationKey = ['updateLogsPipelineState'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof updateLogsPipelineState>>,
		{
			pathParams: UpdateLogsPipelineStatePathParameters;
			data?: BodyType<LogspipelinetypesUpdatablePipelineStateDTO>;
		}
	> = (props) => {
		const { pathParams, data } = props ?? {};

		return updateLogsPipelineState(pathParams, data);
	};

	return { mutationFn, ...mutationOptions };
};

export type UpdateLogsPipelineStateMutationResult = NonNullable<
	Awaited<ReturnType<typeof updateLogsPipelineState>>
>;
export type UpdateLogsPipelineStateMutationBody =
	| BodyType<LogspipelinetypesUpdatablePipelineStateDTO>
	| undefined;
export type UpdateLogsPipelineStateMutationError =
	ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Update logs pipeline state
 */
export const useUpdateLogsPipelineState = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof updateLogsPipelineState>>,
		TError,
		{
			pathParams: UpdateLogsPipelineStatePathParameters;
			data?: BodyType<LogspipelinetypesUpdatablePipelineStateDTO>;
		},
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof updateLogsPipelineState>>,
	TError,
	{
		pathParams: UpdateLogsPipelineStatePathParameters;
		data?: BodyType<LogspipelinetypesUpdatablePipelineStateDTO>;
	},
	TContext
> => {
	return useMutation(getUpdateLogsPipelineStateMutationOptions(options));
};
/**
 * Sets the order the pipelines run in. names must list every pipeline that is not deleted. The new order reaches collectors at the next sync.
 * @summary Reorder logs pipelines
 */
export const updateLogsPipelinesOrder = (
	logspipelinetypesUpdatablePipelineOrderDTO?: BodyType<LogspipelinetypesUpdatablePipelineOrderDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<void>({
		url: `/api/v2/logs/pipelines/order`,
		method: 'PUT',
		headers: { 'Content-Type': 'application/json' },
		data: logspipelinetypesUpdatablePipelineOrderDTO,
		signal,
	});
};

export const getUpdateLogsPipelinesOrderMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof updateLogsPipelinesOrder>>,
		TError,
		{ data?: BodyType<LogspipelinetypesUpdatablePipelineOrderDTO> },
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof updateLogsPipelinesOrder>>,
	TError,
	{ data?: BodyType<LogspipelinetypesUpdatablePipelineOrderDTO> },
	TContext
> => {
	const mutationKey = ['updateLogsPipelinesOrder'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof updateLogsPipelinesOrder>>,
		{ data?: BodyType<LogspipelinetypesUpdatablePipelineOrderDTO> }
	> = (props) => {
		const { data } = props ?? {};

		return updateLogsPipelinesOrder(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type UpdateLogsPipelinesOrderMutationResult = NonNullable<
	Awaited<ReturnType<typeof updateLogsPipelinesOrder>>
>;
export type UpdateLogsPipelinesOrderMutationBody =
	| BodyType<LogspipelinetypesUpdatablePipelineOrderDTO>
	| undefined;
export type UpdateLogsPipelinesOrderMutationError =
	ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Reorder logs pipelines
 */
export const useUpdateLogsPipelinesOrder = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof updateLogsPipelinesOrder>>,
		TError,
		{ data?: BodyType<LogspipelinetypesUpdatablePipelineOrderDTO> },
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof updateLogsPipelinesOrder>>,
	TError,
	{ data?: BodyType<LogspipelinetypesUpdatablePipelineOrderDTO> },
	TContext
> => {
	return useMutation(getUpdateLogsPipelinesOrderMutationOptions(options));
};
