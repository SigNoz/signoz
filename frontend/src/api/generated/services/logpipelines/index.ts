/**
 * ! Do not edit manually
 * * The file has been auto-generated using Orval for SigNoz
 * * regenerate with 'pnpm generate:api'
 * SigNoz
 */
import { useMutation, useQuery } from '@tanstack/react-query';
import type {
	DataTag,
	DefinedInitialDataOptions,
	DefinedUseQueryResult,
	InvalidateOptions,
	MutationFunction,
	QueryClient,
	QueryFunction,
	QueryKey,
	UndefinedInitialDataOptions,
	UseMutationOptions,
	UseMutationResult,
	UseQueryOptions,
	UseQueryResult,
} from '@tanstack/react-query';

import type {
	CreateLogPipeline201,
	DeleteLogPipelinePathParameters,
	GetLogPipeline200,
	GetLogPipelinePathParameters,
	ListLogPipelines200,
	ListLogPipelinesParams,
	LogpipelinetypesPostableLogPipelineDTO,
	LogpipelinetypesUpdatableLogPipelineDTO,
	LogpipelinetypesUpdatableLogPipelinePositionDTO,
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
 * Returns a page of the pipelines in the order they run. `query` is a filter expression over name, display_name, state, created_at and updated_at, for example `state = 'enabled'`; `limit`/`offset` pick the page.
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
	const queryKey = [
		`/api/v2/log_pipelines`,
		...(params ? [params] : []),
	] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof listLogPipelines>>,
		ErrorType<RenderErrorResponseDTO>
	>;
};

export const getListLogPipelinesQueryOptions = <
	TData = Awaited<ReturnType<typeof listLogPipelines>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListLogPipelinesParams,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof listLogPipelines>>, TError, TData>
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
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof listLogPipelines>>,
			TError
		>;
	};
};

export type ListLogPipelinesQueryResult = NonNullable<
	Awaited<ReturnType<typeof listLogPipelines>>
>;
export type ListLogPipelinesQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * Returns a page of the pipelines in the order they run. `query` is a filter expression over name, display_name, state, created_at and updated_at, for example `state = 'enabled'`; `limit`/`offset` pick the page.
 * @summary List log pipelines
 */
export function useListLogPipelines<
	TData = Awaited<ReturnType<typeof listLogPipelines>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params: undefined | ListLogPipelinesParams,
	options: {
		query: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof listLogPipelines>>, TError, TData>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof listLogPipelines>>,
					TError,
					Awaited<ReturnType<typeof listLogPipelines>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listLogPipelines>>,
		TError
	>;
};
/**
 * Returns a page of the pipelines in the order they run. `query` is a filter expression over name, display_name, state, created_at and updated_at, for example `state = 'enabled'`; `limit`/`offset` pick the page.
 * @summary List log pipelines
 */
export function useListLogPipelines<
	TData = Awaited<ReturnType<typeof listLogPipelines>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListLogPipelinesParams,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof listLogPipelines>>, TError, TData>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof listLogPipelines>>,
					TError,
					Awaited<ReturnType<typeof listLogPipelines>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listLogPipelines>>,
		TError
	>;
};
/**
 * Returns a page of the pipelines in the order they run. `query` is a filter expression over name, display_name, state, created_at and updated_at, for example `state = 'enabled'`; `limit`/`offset` pick the page.
 * @summary List log pipelines
 */
export function useListLogPipelines<
	TData = Awaited<ReturnType<typeof listLogPipelines>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListLogPipelinesParams,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof listLogPipelines>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listLogPipelines>>,
		TError
	>;
};
/**
 * Returns a page of the pipelines in the order they run. `query` is a filter expression over name, display_name, state, created_at and updated_at, for example `state = 'enabled'`; `limit`/`offset` pick the page.
 * @summary List log pipelines
 */
export function useListLogPipelines<
	TData = Awaited<ReturnType<typeof listLogPipelines>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListLogPipelinesParams,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof listLogPipelines>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listLogPipelines>>,
		TError
	>;
} {
	const queryOptions = getListLogPipelinesQueryOptions(params, options);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof listLogPipelines>>,
			TError
		>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useListLogPipelines} query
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
 * Creates a pipeline. It is added last in the run order and always created as disabled, so it does not reach collectors until its state is set to enabled.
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

export const getCreateLogPipelineMutationKey = () =>
	['createLogPipeline'] as const;

export const getCreateLogPipelineMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createLogPipeline>>,
		TError,
		CreateLogPipelineMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof createLogPipeline>>,
	TError,
	CreateLogPipelineMutationVariables,
	TContext
> => {
	const mutationKey = getCreateLogPipelineMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof createLogPipeline>>,
		CreateLogPipelineMutationVariables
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
export type CreateLogPipelineMutationVariables = {
	data?: BodyType<LogpipelinetypesPostableLogPipelineDTO>;
};

/**
 * Creates a pipeline. It is added last in the run order and always created as disabled, so it does not reach collectors until its state is set to enabled.
 * @summary Create log pipeline
 */
export const useCreateLogPipeline = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof createLogPipeline>>,
			TError,
			CreateLogPipelineMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof createLogPipeline>>,
	TError,
	CreateLogPipelineMutationVariables,
	TContext
> => {
	return useMutation(getCreateLogPipelineMutationOptions(options), queryClient);
};
/**
 * Deletes a pipeline. The change reaches collectors at the next sync.
 * @summary Delete log pipeline
 */
export const deleteLogPipeline = (
	{ id }: DeleteLogPipelinePathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<void>({
		url: `/api/v2/log_pipelines/${id}`,
		method: 'DELETE',
		signal,
	});
};

export const getDeleteLogPipelineMutationKey = () =>
	['deleteLogPipeline'] as const;

export const getDeleteLogPipelineMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof deleteLogPipeline>>,
		TError,
		DeleteLogPipelineMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof deleteLogPipeline>>,
	TError,
	DeleteLogPipelineMutationVariables,
	TContext
> => {
	const mutationKey = getDeleteLogPipelineMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof deleteLogPipeline>>,
		DeleteLogPipelineMutationVariables
	> = (props) => {
		const { pathParams } = props ?? {};

		return deleteLogPipeline(pathParams);
	};

	return { mutationFn, ...mutationOptions };
};

export type DeleteLogPipelineMutationResult = NonNullable<
	Awaited<ReturnType<typeof deleteLogPipeline>>
>;

export type DeleteLogPipelineMutationError = ErrorType<RenderErrorResponseDTO>;
export type DeleteLogPipelineMutationVariables = {
	pathParams: DeleteLogPipelinePathParameters;
};

/**
 * Deletes a pipeline. The change reaches collectors at the next sync.
 * @summary Delete log pipeline
 */
export const useDeleteLogPipeline = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof deleteLogPipeline>>,
			TError,
			DeleteLogPipelineMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof deleteLogPipeline>>,
	TError,
	DeleteLogPipelineMutationVariables,
	TContext
> => {
	return useMutation(getDeleteLogPipelineMutationOptions(options), queryClient);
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
	const queryKey = [`/api/v2/log_pipelines/${id}`] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof getLogPipeline>>,
		ErrorType<RenderErrorResponseDTO>
	>;
};

export const getGetLogPipelineQueryOptions = <
	TData = Awaited<ReturnType<typeof getLogPipeline>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ id }: GetLogPipelinePathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getLogPipeline>>, TError, TData>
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
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getLogPipeline>>,
			TError
		>;
	};
};

export type GetLogPipelineQueryResult = NonNullable<
	Awaited<ReturnType<typeof getLogPipeline>>
>;
export type GetLogPipelineQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * Returns one pipeline by id.
 * @summary Get log pipeline
 */
export function useGetLogPipeline<
	TData = Awaited<ReturnType<typeof getLogPipeline>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetLogPipelinePathParameters,
	options: {
		query: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getLogPipeline>>, TError, TData>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof getLogPipeline>>,
					TError,
					Awaited<ReturnType<typeof getLogPipeline>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getLogPipeline>>,
		TError
	>;
};
/**
 * Returns one pipeline by id.
 * @summary Get log pipeline
 */
export function useGetLogPipeline<
	TData = Awaited<ReturnType<typeof getLogPipeline>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetLogPipelinePathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getLogPipeline>>, TError, TData>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof getLogPipeline>>,
					TError,
					Awaited<ReturnType<typeof getLogPipeline>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getLogPipeline>>,
		TError
	>;
};
/**
 * Returns one pipeline by id.
 * @summary Get log pipeline
 */
export function useGetLogPipeline<
	TData = Awaited<ReturnType<typeof getLogPipeline>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetLogPipelinePathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getLogPipeline>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getLogPipeline>>,
		TError
	>;
};
/**
 * Returns one pipeline by id.
 * @summary Get log pipeline
 */
export function useGetLogPipeline<
	TData = Awaited<ReturnType<typeof getLogPipeline>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ id }: GetLogPipelinePathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getLogPipeline>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getLogPipeline>>,
		TError
	>;
} {
	const queryOptions = getGetLogPipelineQueryOptions({ id }, options);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getLogPipeline>>,
			TError
		>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useGetLogPipeline} query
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
 * Replaces the display name, filter, spec and state of a pipeline; the name stays. Send the state to enable or disable it. Changes reach collectors at the next sync.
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

export const getUpdateLogPipelineMutationKey = () =>
	['updateLogPipeline'] as const;

export const getUpdateLogPipelineMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof updateLogPipeline>>,
		TError,
		UpdateLogPipelineMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof updateLogPipeline>>,
	TError,
	UpdateLogPipelineMutationVariables,
	TContext
> => {
	const mutationKey = getUpdateLogPipelineMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof updateLogPipeline>>,
		UpdateLogPipelineMutationVariables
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
export type UpdateLogPipelineMutationVariables = {
	pathParams: UpdateLogPipelinePathParameters;
	data?: BodyType<LogpipelinetypesUpdatableLogPipelineDTO>;
};

/**
 * Replaces the display name, filter, spec and state of a pipeline; the name stays. Send the state to enable or disable it. Changes reach collectors at the next sync.
 * @summary Update log pipeline
 */
export const useUpdateLogPipeline = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof updateLogPipeline>>,
			TError,
			UpdateLogPipelineMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof updateLogPipeline>>,
	TError,
	UpdateLogPipelineMutationVariables,
	TContext
> => {
	return useMutation(getUpdateLogPipelineMutationOptions(options), queryClient);
};
/**
 * Sets the order the pipelines run in. ids must list every pipeline. The new order reaches collectors at the next sync.
 * @summary Reorder log pipelines
 */
export const updateLogPipelinesPosition = (
	logpipelinetypesUpdatableLogPipelinePositionDTO?: BodyType<LogpipelinetypesUpdatableLogPipelinePositionDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<void>({
		url: `/api/v2/log_pipelines/position`,
		method: 'PUT',
		headers: { 'Content-Type': 'application/json' },
		data: logpipelinetypesUpdatableLogPipelinePositionDTO,
		signal,
	});
};

export const getUpdateLogPipelinesPositionMutationKey = () =>
	['updateLogPipelinesPosition'] as const;

export const getUpdateLogPipelinesPositionMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof updateLogPipelinesPosition>>,
		TError,
		UpdateLogPipelinesPositionMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof updateLogPipelinesPosition>>,
	TError,
	UpdateLogPipelinesPositionMutationVariables,
	TContext
> => {
	const mutationKey = getUpdateLogPipelinesPositionMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof updateLogPipelinesPosition>>,
		UpdateLogPipelinesPositionMutationVariables
	> = (props) => {
		const { data } = props ?? {};

		return updateLogPipelinesPosition(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type UpdateLogPipelinesPositionMutationResult = NonNullable<
	Awaited<ReturnType<typeof updateLogPipelinesPosition>>
>;
export type UpdateLogPipelinesPositionMutationBody =
	| BodyType<LogpipelinetypesUpdatableLogPipelinePositionDTO>
	| undefined;
export type UpdateLogPipelinesPositionMutationError =
	ErrorType<RenderErrorResponseDTO>;
export type UpdateLogPipelinesPositionMutationVariables = {
	data?: BodyType<LogpipelinetypesUpdatableLogPipelinePositionDTO>;
};

/**
 * Sets the order the pipelines run in. ids must list every pipeline. The new order reaches collectors at the next sync.
 * @summary Reorder log pipelines
 */
export const useUpdateLogPipelinesPosition = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof updateLogPipelinesPosition>>,
			TError,
			UpdateLogPipelinesPositionMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof updateLogPipelinesPosition>>,
	TError,
	UpdateLogPipelinesPositionMutationVariables,
	TContext
> => {
	return useMutation(
		getUpdateLogPipelinesPositionMutationOptions(options),
		queryClient,
	);
};
