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
	GetQuickFilters200,
	GetQuickFiltersPathParameters,
	ListQuickFilters200,
	QuickfiltertypesUpdatableQuickFiltersDTO,
	RenderErrorResponseDTO,
	UpdateQuickFiltersPathParameters,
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
 * Returns the org's quick filters for every source, each filter as a telemetry field key.
 * @summary List quick filters
 */
export const listQuickFilters = (signal?: AbortSignal) => {
	return GeneratedAPIInstance<ListQuickFilters200>({
		url: `/api/v2/quick_filters`,
		method: 'GET',
		signal,
	});
};

export const getListQuickFiltersQueryKey = () => {
	const queryKey = [`/api/v2/quick_filters`] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof listQuickFilters>>,
		ErrorType<RenderErrorResponseDTO>
	>;
};

export const getListQuickFiltersQueryOptions = <
	TData = Awaited<ReturnType<typeof listQuickFilters>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(options?: {
	query?: Partial<
		UseQueryOptions<Awaited<ReturnType<typeof listQuickFilters>>, TError, TData>
	>;
}) => {
	const { query: queryOptions } = options ?? {};

	const queryKey = queryOptions?.queryKey ?? getListQuickFiltersQueryKey();

	const queryFn: QueryFunction<Awaited<ReturnType<typeof listQuickFilters>>> = ({
		signal,
	}) => listQuickFilters(signal);

	return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
		Awaited<ReturnType<typeof listQuickFilters>>,
		TError,
		TData
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof listQuickFilters>>,
			TError
		>;
	};
};

export type ListQuickFiltersQueryResult = NonNullable<
	Awaited<ReturnType<typeof listQuickFilters>>
>;
export type ListQuickFiltersQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * Returns the org's quick filters for every source, each filter as a telemetry field key.
 * @summary List quick filters
 */
export function useListQuickFilters<
	TData = Awaited<ReturnType<typeof listQuickFilters>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	options: {
		query: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof listQuickFilters>>, TError, TData>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof listQuickFilters>>,
					TError,
					Awaited<ReturnType<typeof listQuickFilters>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listQuickFilters>>,
		TError
	>;
};
/**
 * Returns the org's quick filters for every source, each filter as a telemetry field key.
 * @summary List quick filters
 */
export function useListQuickFilters<
	TData = Awaited<ReturnType<typeof listQuickFilters>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof listQuickFilters>>, TError, TData>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof listQuickFilters>>,
					TError,
					Awaited<ReturnType<typeof listQuickFilters>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listQuickFilters>>,
		TError
	>;
};
/**
 * Returns the org's quick filters for every source, each filter as a telemetry field key.
 * @summary List quick filters
 */
export function useListQuickFilters<
	TData = Awaited<ReturnType<typeof listQuickFilters>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof listQuickFilters>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listQuickFilters>>,
		TError
	>;
};
/**
 * Returns the org's quick filters for every source, each filter as a telemetry field key.
 * @summary List quick filters
 */
export function useListQuickFilters<
	TData = Awaited<ReturnType<typeof listQuickFilters>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof listQuickFilters>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listQuickFilters>>,
		TError
	>;
} {
	const queryOptions = getListQuickFiltersQueryOptions(options);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof listQuickFilters>>,
			TError
		>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useListQuickFilters} query
 */
export const invalidateListQuickFilters = async (
	queryClient: QueryClient,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getListQuickFiltersQueryKey() },
		options,
	);

	return queryClient;
};

/**
 * Returns the org's quick filters for one source, each filter as a telemetry field key.
 * @summary Get a source's quick filters
 */
export const getQuickFilters = (
	{ source }: GetQuickFiltersPathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<GetQuickFilters200>({
		url: `/api/v2/quick_filters/${source}`,
		method: 'GET',
		signal,
	});
};

export const getGetQuickFiltersQueryKey = ({
	source,
}: GetQuickFiltersPathParameters) => {
	const queryKey = [`/api/v2/quick_filters/${source}`] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof getQuickFilters>>,
		ErrorType<RenderErrorResponseDTO>
	>;
};

export const getGetQuickFiltersQueryOptions = <
	TData = Awaited<ReturnType<typeof getQuickFilters>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ source }: GetQuickFiltersPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getQuickFilters>>, TError, TData>
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey =
		queryOptions?.queryKey ?? getGetQuickFiltersQueryKey({ source });

	const queryFn: QueryFunction<Awaited<ReturnType<typeof getQuickFilters>>> = ({
		signal,
	}) => getQuickFilters({ source }, signal);

	return {
		queryKey,
		queryFn,
		enabled: source !== null && source !== undefined,
		...queryOptions,
	} as UseQueryOptions<
		Awaited<ReturnType<typeof getQuickFilters>>,
		TError,
		TData
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getQuickFilters>>,
			TError
		>;
	};
};

export type GetQuickFiltersQueryResult = NonNullable<
	Awaited<ReturnType<typeof getQuickFilters>>
>;
export type GetQuickFiltersQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * Returns the org's quick filters for one source, each filter as a telemetry field key.
 * @summary Get a source's quick filters
 */
export function useGetQuickFilters<
	TData = Awaited<ReturnType<typeof getQuickFilters>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetQuickFiltersPathParameters,
	options: {
		query: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getQuickFilters>>, TError, TData>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof getQuickFilters>>,
					TError,
					Awaited<ReturnType<typeof getQuickFilters>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getQuickFilters>>,
		TError
	>;
};
/**
 * Returns the org's quick filters for one source, each filter as a telemetry field key.
 * @summary Get a source's quick filters
 */
export function useGetQuickFilters<
	TData = Awaited<ReturnType<typeof getQuickFilters>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetQuickFiltersPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getQuickFilters>>, TError, TData>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof getQuickFilters>>,
					TError,
					Awaited<ReturnType<typeof getQuickFilters>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getQuickFilters>>,
		TError
	>;
};
/**
 * Returns the org's quick filters for one source, each filter as a telemetry field key.
 * @summary Get a source's quick filters
 */
export function useGetQuickFilters<
	TData = Awaited<ReturnType<typeof getQuickFilters>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetQuickFiltersPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getQuickFilters>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getQuickFilters>>,
		TError
	>;
};
/**
 * Returns the org's quick filters for one source, each filter as a telemetry field key.
 * @summary Get a source's quick filters
 */
export function useGetQuickFilters<
	TData = Awaited<ReturnType<typeof getQuickFilters>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ source }: GetQuickFiltersPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getQuickFilters>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getQuickFilters>>,
		TError
	>;
} {
	const queryOptions = getGetQuickFiltersQueryOptions({ source }, options);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getQuickFilters>>,
			TError
		>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useGetQuickFilters} query
 */
export const invalidateGetQuickFilters = async (
	queryClient: QueryClient,
	{ source }: GetQuickFiltersPathParameters,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getGetQuickFiltersQueryKey({ source }) },
		options,
	);

	return queryClient;
};

/**
 * Replaces the org's quick filters for the source named in the path.
 * @summary Update quick filters
 */
export const updateQuickFilters = (
	{ source }: UpdateQuickFiltersPathParameters,
	quickfiltertypesUpdatableQuickFiltersDTO?: BodyType<QuickfiltertypesUpdatableQuickFiltersDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<void>({
		url: `/api/v2/quick_filters/${source}`,
		method: 'PUT',
		headers: { 'Content-Type': 'application/json' },
		data: quickfiltertypesUpdatableQuickFiltersDTO,
		signal,
	});
};

export const getUpdateQuickFiltersMutationKey = () =>
	['updateQuickFilters'] as const;

export const getUpdateQuickFiltersMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof updateQuickFilters>>,
		TError,
		UpdateQuickFiltersMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof updateQuickFilters>>,
	TError,
	UpdateQuickFiltersMutationVariables,
	TContext
> => {
	const mutationKey = getUpdateQuickFiltersMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof updateQuickFilters>>,
		UpdateQuickFiltersMutationVariables
	> = (props) => {
		const { pathParams, data } = props ?? {};

		return updateQuickFilters(pathParams, data);
	};

	return { mutationFn, ...mutationOptions };
};

export type UpdateQuickFiltersMutationResult = NonNullable<
	Awaited<ReturnType<typeof updateQuickFilters>>
>;
export type UpdateQuickFiltersMutationBody =
	| BodyType<QuickfiltertypesUpdatableQuickFiltersDTO>
	| undefined;
export type UpdateQuickFiltersMutationError = ErrorType<RenderErrorResponseDTO>;
export type UpdateQuickFiltersMutationVariables = {
	pathParams: UpdateQuickFiltersPathParameters;
	data?: BodyType<QuickfiltertypesUpdatableQuickFiltersDTO>;
};

/**
 * Replaces the org's quick filters for the source named in the path.
 * @summary Update quick filters
 */
export const useUpdateQuickFilters = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof updateQuickFilters>>,
			TError,
			UpdateQuickFiltersMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof updateQuickFilters>>,
	TError,
	UpdateQuickFiltersMutationVariables,
	TContext
> => {
	return useMutation(getUpdateQuickFiltersMutationOptions(options), queryClient);
};
