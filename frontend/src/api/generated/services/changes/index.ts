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
	ChangetypesPostableChangesDTO,
	ListChanges200,
	ListChangesFieldKeys200,
	ListChangesFieldKeysParams,
	ListChangesFieldValues200,
	ListChangesFieldValuesParams,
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
 * Returns one page of changes of a kind in a time range, newest first by default. A deployment is one record per service, environment and version, placed at the first time the version was seen.
 * @summary List changes
 */
export const listChanges = (
	changetypesPostableChangesDTO?: BodyType<ChangetypesPostableChangesDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<ListChanges200>({
		url: `/api/v1/changes`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: changetypesPostableChangesDTO,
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
		{ data?: BodyType<ChangetypesPostableChangesDTO> },
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof listChanges>>,
	TError,
	{ data?: BodyType<ChangetypesPostableChangesDTO> },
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
		{ data?: BodyType<ChangetypesPostableChangesDTO> }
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
	| BodyType<ChangetypesPostableChangesDTO>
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
		{ data?: BodyType<ChangetypesPostableChangesDTO> },
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof listChanges>>,
	TError,
	{ data?: BodyType<ChangetypesPostableChangesDTO> },
	TContext
> => {
	return useMutation(getListChangesMutationOptions(options));
};
/**
 * Returns the keys a changes or overlays filter can use: the columns, and every label and metadata key seen in the time range.
 * @summary List change field keys
 */
export const listChangesFieldKeys = (
	params: ListChangesFieldKeysParams,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<ListChangesFieldKeys200>({
		url: `/api/v1/changes/fields/keys`,
		method: 'GET',
		params,
		signal,
	});
};

export const getListChangesFieldKeysQueryKey = (
	params?: ListChangesFieldKeysParams,
) => {
	return [`/api/v1/changes/fields/keys`, ...(params ? [params] : [])] as const;
};

export const getListChangesFieldKeysQueryOptions = <
	TData = Awaited<ReturnType<typeof listChangesFieldKeys>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params: ListChangesFieldKeysParams,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof listChangesFieldKeys>>,
			TError,
			TData
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey =
		queryOptions?.queryKey ?? getListChangesFieldKeysQueryKey(params);

	const queryFn: QueryFunction<
		Awaited<ReturnType<typeof listChangesFieldKeys>>
	> = ({ signal }) => listChangesFieldKeys(params, signal);

	return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
		Awaited<ReturnType<typeof listChangesFieldKeys>>,
		TError,
		TData
	> & { queryKey: QueryKey };
};

export type ListChangesFieldKeysQueryResult = NonNullable<
	Awaited<ReturnType<typeof listChangesFieldKeys>>
>;
export type ListChangesFieldKeysQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * @summary List change field keys
 */

export function useListChangesFieldKeys<
	TData = Awaited<ReturnType<typeof listChangesFieldKeys>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params: ListChangesFieldKeysParams,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof listChangesFieldKeys>>,
			TError,
			TData
		>;
	},
): UseQueryResult<TData, TError> & { queryKey: QueryKey } {
	const queryOptions = getListChangesFieldKeysQueryOptions(params, options);

	const query = useQuery(queryOptions) as UseQueryResult<TData, TError> & {
		queryKey: QueryKey;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary List change field keys
 */
export const invalidateListChangesFieldKeys = async (
	queryClient: QueryClient,
	params: ListChangesFieldKeysParams,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getListChangesFieldKeysQueryKey(params) },
		options,
	);

	return queryClient;
};

/**
 * Returns the distinct values of one filter key seen in the time range.
 * @summary List change field values
 */
export const listChangesFieldValues = (
	params: ListChangesFieldValuesParams,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<ListChangesFieldValues200>({
		url: `/api/v1/changes/fields/values`,
		method: 'GET',
		params,
		signal,
	});
};

export const getListChangesFieldValuesQueryKey = (
	params?: ListChangesFieldValuesParams,
) => {
	return [`/api/v1/changes/fields/values`, ...(params ? [params] : [])] as const;
};

export const getListChangesFieldValuesQueryOptions = <
	TData = Awaited<ReturnType<typeof listChangesFieldValues>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params: ListChangesFieldValuesParams,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof listChangesFieldValues>>,
			TError,
			TData
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey =
		queryOptions?.queryKey ?? getListChangesFieldValuesQueryKey(params);

	const queryFn: QueryFunction<
		Awaited<ReturnType<typeof listChangesFieldValues>>
	> = ({ signal }) => listChangesFieldValues(params, signal);

	return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
		Awaited<ReturnType<typeof listChangesFieldValues>>,
		TError,
		TData
	> & { queryKey: QueryKey };
};

export type ListChangesFieldValuesQueryResult = NonNullable<
	Awaited<ReturnType<typeof listChangesFieldValues>>
>;
export type ListChangesFieldValuesQueryError =
	ErrorType<RenderErrorResponseDTO>;

/**
 * @summary List change field values
 */

export function useListChangesFieldValues<
	TData = Awaited<ReturnType<typeof listChangesFieldValues>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params: ListChangesFieldValuesParams,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof listChangesFieldValues>>,
			TError,
			TData
		>;
	},
): UseQueryResult<TData, TError> & { queryKey: QueryKey } {
	const queryOptions = getListChangesFieldValuesQueryOptions(params, options);

	const query = useQuery(queryOptions) as UseQueryResult<TData, TError> & {
		queryKey: QueryKey;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary List change field values
 */
export const invalidateListChangesFieldValues = async (
	queryClient: QueryClient,
	params: ListChangesFieldValuesParams,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getListChangesFieldValuesQueryKey(params) },
		options,
	);

	return queryClient;
};
