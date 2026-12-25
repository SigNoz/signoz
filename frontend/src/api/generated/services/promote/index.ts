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
	IndexMaterializedPaths200,
	ListPromotedPaths200,
	ListPromotedPathsParams,
	PromotetypesPostableIndexMaterializedPathsDTO,
	PromotetypesPromotePathDTO,
	RenderErrorResponseDTO,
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
 * This endpoint lists the promoted paths of every JSON column, each annotated with its signal and context. The signal, context, promoted and indexes query parameters filter the listing.
 * @summary List promoted paths
 */
export const listPromotedPaths = (
	params?: ListPromotedPathsParams,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<ListPromotedPaths200>({
		url: `/api/v1/promoted_paths`,
		method: 'GET',
		params,
		signal,
	});
};

export const getListPromotedPathsQueryKey = (
	params?: ListPromotedPathsParams,
) => {
	const queryKey = [
		`/api/v1/promoted_paths`,
		...(params ? [params] : []),
	] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof listPromotedPaths>>,
		ErrorType<RenderErrorResponseDTO>
	>;
};

export const getListPromotedPathsQueryOptions = <
	TData = Awaited<ReturnType<typeof listPromotedPaths>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListPromotedPathsParams,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof listPromotedPaths>>, TError, TData>
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey =
		queryOptions?.queryKey ?? getListPromotedPathsQueryKey(params);

	const queryFn: QueryFunction<
		Awaited<ReturnType<typeof listPromotedPaths>>
	> = ({ signal }) => listPromotedPaths(params, signal);

	return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
		Awaited<ReturnType<typeof listPromotedPaths>>,
		TError,
		TData
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof listPromotedPaths>>,
			TError
		>;
	};
};

export type ListPromotedPathsQueryResult = NonNullable<
	Awaited<ReturnType<typeof listPromotedPaths>>
>;
export type ListPromotedPathsQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * This endpoint lists the promoted paths of every JSON column, each annotated with its signal and context. The signal, context, promoted and indexes query parameters filter the listing.
 * @summary List promoted paths
 */
export function useListPromotedPaths<
	TData = Awaited<ReturnType<typeof listPromotedPaths>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params: undefined | ListPromotedPathsParams,
	options: {
		query: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof listPromotedPaths>>, TError, TData>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof listPromotedPaths>>,
					TError,
					Awaited<ReturnType<typeof listPromotedPaths>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listPromotedPaths>>,
		TError
	>;
};
/**
 * This endpoint lists the promoted paths of every JSON column, each annotated with its signal and context. The signal, context, promoted and indexes query parameters filter the listing.
 * @summary List promoted paths
 */
export function useListPromotedPaths<
	TData = Awaited<ReturnType<typeof listPromotedPaths>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListPromotedPathsParams,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof listPromotedPaths>>, TError, TData>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof listPromotedPaths>>,
					TError,
					Awaited<ReturnType<typeof listPromotedPaths>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listPromotedPaths>>,
		TError
	>;
};
/**
 * This endpoint lists the promoted paths of every JSON column, each annotated with its signal and context. The signal, context, promoted and indexes query parameters filter the listing.
 * @summary List promoted paths
 */
export function useListPromotedPaths<
	TData = Awaited<ReturnType<typeof listPromotedPaths>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListPromotedPathsParams,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof listPromotedPaths>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listPromotedPaths>>,
		TError
	>;
};
/**
 * This endpoint lists the promoted paths of every JSON column, each annotated with its signal and context. The signal, context, promoted and indexes query parameters filter the listing.
 * @summary List promoted paths
 */
export function useListPromotedPaths<
	TData = Awaited<ReturnType<typeof listPromotedPaths>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListPromotedPathsParams,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof listPromotedPaths>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listPromotedPaths>>,
		TError
	>;
} {
	const queryOptions = getListPromotedPathsQueryOptions(params, options);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof listPromotedPaths>>,
			TError
		>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useListPromotedPaths} query
 */
export const invalidateListPromotedPaths = async (
	queryClient: QueryClient,
	params?: ListPromotedPathsParams,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getListPromotedPathsQueryKey(params) },
		options,
	);

	return queryClient;
};

/**
 * This endpoint promotes paths of JSON columns to their promoted columns. Each path names its promotion target with its signal and context, e.g. traces/attribute.
 * @summary Promote paths
 */
export const promotePaths = (
	promotetypesPromotePathDTONull?: BodyType<PromotetypesPromotePathDTO[] | null>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<void>({
		url: `/api/v1/promoted_paths`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: promotetypesPromotePathDTONull,
		signal,
	});
};

export const getPromotePathsMutationKey = () => ['promotePaths'] as const;

export const getPromotePathsMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof promotePaths>>,
		TError,
		PromotePathsMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof promotePaths>>,
	TError,
	PromotePathsMutationVariables,
	TContext
> => {
	const mutationKey = getPromotePathsMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof promotePaths>>,
		PromotePathsMutationVariables
	> = (props) => {
		const { data } = props ?? {};

		return promotePaths(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type PromotePathsMutationResult = NonNullable<
	Awaited<ReturnType<typeof promotePaths>>
>;
export type PromotePathsMutationBody =
	| BodyType<PromotetypesPromotePathDTO[] | null>
	| undefined;
export type PromotePathsMutationError = ErrorType<RenderErrorResponseDTO>;
export type PromotePathsMutationVariables = {
	data?: BodyType<PromotetypesPromotePathDTO[] | null>;
};

/**
 * This endpoint promotes paths of JSON columns to their promoted columns. Each path names its promotion target with its signal and context, e.g. traces/attribute.
 * @summary Promote paths
 */
export const usePromotePaths = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof promotePaths>>,
			TError,
			PromotePathsMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof promotePaths>>,
	TError,
	PromotePathsMutationVariables,
	TContext
> => {
	return useMutation(getPromotePathsMutationOptions(options), queryClient);
};
/**
 * This endpoint indexes the JSON sub-columns of materialized paths whose columns are indexed and returns the indexed and skipped paths.
 * @summary Index materialized paths
 */
export const indexMaterializedPaths = (
	promotetypesPostableIndexMaterializedPathsDTO?: BodyType<PromotetypesPostableIndexMaterializedPathsDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<IndexMaterializedPaths200>({
		url: `/api/v1/promoted_paths/materialized`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: promotetypesPostableIndexMaterializedPathsDTO,
		signal,
	});
};

export const getIndexMaterializedPathsMutationKey = () =>
	['indexMaterializedPaths'] as const;

export const getIndexMaterializedPathsMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof indexMaterializedPaths>>,
		TError,
		IndexMaterializedPathsMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof indexMaterializedPaths>>,
	TError,
	IndexMaterializedPathsMutationVariables,
	TContext
> => {
	const mutationKey = getIndexMaterializedPathsMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof indexMaterializedPaths>>,
		IndexMaterializedPathsMutationVariables
	> = (props) => {
		const { data } = props ?? {};

		return indexMaterializedPaths(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type IndexMaterializedPathsMutationResult = NonNullable<
	Awaited<ReturnType<typeof indexMaterializedPaths>>
>;
export type IndexMaterializedPathsMutationBody =
	| BodyType<PromotetypesPostableIndexMaterializedPathsDTO>
	| undefined;
export type IndexMaterializedPathsMutationError =
	ErrorType<RenderErrorResponseDTO>;
export type IndexMaterializedPathsMutationVariables = {
	data?: BodyType<PromotetypesPostableIndexMaterializedPathsDTO>;
};

/**
 * This endpoint indexes the JSON sub-columns of materialized paths whose columns are indexed and returns the indexed and skipped paths.
 * @summary Index materialized paths
 */
export const useIndexMaterializedPaths = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof indexMaterializedPaths>>,
			TError,
			IndexMaterializedPathsMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof indexMaterializedPaths>>,
	TError,
	IndexMaterializedPathsMutationVariables,
	TContext
> => {
	return useMutation(
		getIndexMaterializedPathsMutationOptions(options),
		queryClient,
	);
};
