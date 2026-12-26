/**
 * ! Do not edit manually
 * * The file has been auto-generated using Orval for SigNoz
 * * regenerate with 'pnpm generate:api'
 * SigNoz
 */
import { useQuery } from '@tanstack/react-query';
import type {
	DataTag,
	DefinedInitialDataOptions,
	DefinedUseQueryResult,
	InvalidateOptions,
	QueryClient,
	QueryFunction,
	QueryKey,
	UndefinedInitialDataOptions,
	UseQueryOptions,
	UseQueryResult,
} from '@tanstack/react-query';

import type {
	GetAIObservabilityFieldsKeys200,
	GetAIObservabilityFieldsKeysParams,
	GetAIObservabilityFieldsValues200,
	GetAIObservabilityFieldsValuesParams,
	RenderErrorResponseDTO,
} from '../sigNoz.schemas';

import { GeneratedAPIInstance } from '../../../generatedAPIInstance';
import type { ErrorType } from '../../../generatedAPIInstance';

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
 * This endpoint returns the field keys the AI observability explorer can filter on, including the computed per-trace aggregates
 * @summary Get AI observability field keys
 */
export const getAIObservabilityFieldsKeys = (
	params?: GetAIObservabilityFieldsKeysParams,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<GetAIObservabilityFieldsKeys200>({
		url: `/api/v1/ai_observability/fields/keys`,
		method: 'GET',
		params,
		signal,
	});
};

export const getGetAIObservabilityFieldsKeysQueryKey = (
	params?: GetAIObservabilityFieldsKeysParams,
) => {
	const queryKey = [
		`/api/v1/ai_observability/fields/keys`,
		...(params ? [params] : []),
	] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof getAIObservabilityFieldsKeys>>,
		ErrorType<RenderErrorResponseDTO>
	>;
};

export const getGetAIObservabilityFieldsKeysQueryOptions = <
	TData = Awaited<ReturnType<typeof getAIObservabilityFieldsKeys>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: GetAIObservabilityFieldsKeysParams,
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof getAIObservabilityFieldsKeys>>,
				TError,
				TData
			>
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey =
		queryOptions?.queryKey ?? getGetAIObservabilityFieldsKeysQueryKey(params);

	const queryFn: QueryFunction<
		Awaited<ReturnType<typeof getAIObservabilityFieldsKeys>>
	> = ({ signal }) => getAIObservabilityFieldsKeys(params, signal);

	return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
		Awaited<ReturnType<typeof getAIObservabilityFieldsKeys>>,
		TError,
		TData
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getAIObservabilityFieldsKeys>>,
			TError
		>;
	};
};

export type GetAIObservabilityFieldsKeysQueryResult = NonNullable<
	Awaited<ReturnType<typeof getAIObservabilityFieldsKeys>>
>;
export type GetAIObservabilityFieldsKeysQueryError =
	ErrorType<RenderErrorResponseDTO>;

/**
 * This endpoint returns the field keys the AI observability explorer can filter on, including the computed per-trace aggregates
 * @summary Get AI observability field keys
 */
export function useGetAIObservabilityFieldsKeys<
	TData = Awaited<ReturnType<typeof getAIObservabilityFieldsKeys>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params: undefined | GetAIObservabilityFieldsKeysParams,
	options: {
		query: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof getAIObservabilityFieldsKeys>>,
				TError,
				TData
			>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof getAIObservabilityFieldsKeys>>,
					TError,
					Awaited<ReturnType<typeof getAIObservabilityFieldsKeys>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getAIObservabilityFieldsKeys>>,
		TError
	>;
};
/**
 * This endpoint returns the field keys the AI observability explorer can filter on, including the computed per-trace aggregates
 * @summary Get AI observability field keys
 */
export function useGetAIObservabilityFieldsKeys<
	TData = Awaited<ReturnType<typeof getAIObservabilityFieldsKeys>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: GetAIObservabilityFieldsKeysParams,
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof getAIObservabilityFieldsKeys>>,
				TError,
				TData
			>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof getAIObservabilityFieldsKeys>>,
					TError,
					Awaited<ReturnType<typeof getAIObservabilityFieldsKeys>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getAIObservabilityFieldsKeys>>,
		TError
	>;
};
/**
 * This endpoint returns the field keys the AI observability explorer can filter on, including the computed per-trace aggregates
 * @summary Get AI observability field keys
 */
export function useGetAIObservabilityFieldsKeys<
	TData = Awaited<ReturnType<typeof getAIObservabilityFieldsKeys>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: GetAIObservabilityFieldsKeysParams,
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof getAIObservabilityFieldsKeys>>,
				TError,
				TData
			>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getAIObservabilityFieldsKeys>>,
		TError
	>;
};
/**
 * This endpoint returns the field keys the AI observability explorer can filter on, including the computed per-trace aggregates
 * @summary Get AI observability field keys
 */
export function useGetAIObservabilityFieldsKeys<
	TData = Awaited<ReturnType<typeof getAIObservabilityFieldsKeys>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: GetAIObservabilityFieldsKeysParams,
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof getAIObservabilityFieldsKeys>>,
				TError,
				TData
			>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getAIObservabilityFieldsKeys>>,
		TError
	>;
} {
	const queryOptions = getGetAIObservabilityFieldsKeysQueryOptions(
		params,
		options,
	);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getAIObservabilityFieldsKeys>>,
			TError
		>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useGetAIObservabilityFieldsKeys} query
 */
export const invalidateGetAIObservabilityFieldsKeys = async (
	queryClient: QueryClient,
	params?: GetAIObservabilityFieldsKeysParams,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getGetAIObservabilityFieldsKeysQueryKey(params) },
		options,
	);

	return queryClient;
};

/**
 * This endpoint returns the values the AI observability explorer can filter a field key on
 * @summary Get AI observability field values
 */
export const getAIObservabilityFieldsValues = (
	params?: GetAIObservabilityFieldsValuesParams,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<GetAIObservabilityFieldsValues200>({
		url: `/api/v1/ai_observability/fields/values`,
		method: 'GET',
		params,
		signal,
	});
};

export const getGetAIObservabilityFieldsValuesQueryKey = (
	params?: GetAIObservabilityFieldsValuesParams,
) => {
	const queryKey = [
		`/api/v1/ai_observability/fields/values`,
		...(params ? [params] : []),
	] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof getAIObservabilityFieldsValues>>,
		ErrorType<RenderErrorResponseDTO>
	>;
};

export const getGetAIObservabilityFieldsValuesQueryOptions = <
	TData = Awaited<ReturnType<typeof getAIObservabilityFieldsValues>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: GetAIObservabilityFieldsValuesParams,
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof getAIObservabilityFieldsValues>>,
				TError,
				TData
			>
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey =
		queryOptions?.queryKey ?? getGetAIObservabilityFieldsValuesQueryKey(params);

	const queryFn: QueryFunction<
		Awaited<ReturnType<typeof getAIObservabilityFieldsValues>>
	> = ({ signal }) => getAIObservabilityFieldsValues(params, signal);

	return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
		Awaited<ReturnType<typeof getAIObservabilityFieldsValues>>,
		TError,
		TData
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getAIObservabilityFieldsValues>>,
			TError
		>;
	};
};

export type GetAIObservabilityFieldsValuesQueryResult = NonNullable<
	Awaited<ReturnType<typeof getAIObservabilityFieldsValues>>
>;
export type GetAIObservabilityFieldsValuesQueryError =
	ErrorType<RenderErrorResponseDTO>;

/**
 * This endpoint returns the values the AI observability explorer can filter a field key on
 * @summary Get AI observability field values
 */
export function useGetAIObservabilityFieldsValues<
	TData = Awaited<ReturnType<typeof getAIObservabilityFieldsValues>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params: undefined | GetAIObservabilityFieldsValuesParams,
	options: {
		query: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof getAIObservabilityFieldsValues>>,
				TError,
				TData
			>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof getAIObservabilityFieldsValues>>,
					TError,
					Awaited<ReturnType<typeof getAIObservabilityFieldsValues>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getAIObservabilityFieldsValues>>,
		TError
	>;
};
/**
 * This endpoint returns the values the AI observability explorer can filter a field key on
 * @summary Get AI observability field values
 */
export function useGetAIObservabilityFieldsValues<
	TData = Awaited<ReturnType<typeof getAIObservabilityFieldsValues>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: GetAIObservabilityFieldsValuesParams,
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof getAIObservabilityFieldsValues>>,
				TError,
				TData
			>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof getAIObservabilityFieldsValues>>,
					TError,
					Awaited<ReturnType<typeof getAIObservabilityFieldsValues>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getAIObservabilityFieldsValues>>,
		TError
	>;
};
/**
 * This endpoint returns the values the AI observability explorer can filter a field key on
 * @summary Get AI observability field values
 */
export function useGetAIObservabilityFieldsValues<
	TData = Awaited<ReturnType<typeof getAIObservabilityFieldsValues>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: GetAIObservabilityFieldsValuesParams,
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof getAIObservabilityFieldsValues>>,
				TError,
				TData
			>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getAIObservabilityFieldsValues>>,
		TError
	>;
};
/**
 * This endpoint returns the values the AI observability explorer can filter a field key on
 * @summary Get AI observability field values
 */
export function useGetAIObservabilityFieldsValues<
	TData = Awaited<ReturnType<typeof getAIObservabilityFieldsValues>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: GetAIObservabilityFieldsValuesParams,
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof getAIObservabilityFieldsValues>>,
				TError,
				TData
			>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getAIObservabilityFieldsValues>>,
		TError
	>;
} {
	const queryOptions = getGetAIObservabilityFieldsValuesQueryOptions(
		params,
		options,
	);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getAIObservabilityFieldsValues>>,
			TError
		>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useGetAIObservabilityFieldsValues} query
 */
export const invalidateGetAIObservabilityFieldsValues = async (
	queryClient: QueryClient,
	params?: GetAIObservabilityFieldsValuesParams,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getGetAIObservabilityFieldsValuesQueryKey(params) },
		options,
	);

	return queryClient;
};
