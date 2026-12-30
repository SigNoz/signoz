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
	CreateSnip201,
	GetSnip200,
	GetSnipPathParameters,
	RenderErrorResponseDTO,
	SnippertypesPostableSnipDTO,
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
 * Creates or returns an existing short URL snip for the given relative URL within the caller's organization.
 * @summary Create snip
 */
export const createSnip = (
	snippertypesPostableSnipDTO?: BodyType<SnippertypesPostableSnipDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<CreateSnip201>({
		url: `/api/v1/snips`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: snippertypesPostableSnipDTO,
		signal,
	});
};

export const getCreateSnipMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createSnip>>,
		TError,
		{ data?: BodyType<SnippertypesPostableSnipDTO> },
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof createSnip>>,
	TError,
	{ data?: BodyType<SnippertypesPostableSnipDTO> },
	TContext
> => {
	const mutationKey = ['createSnip'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof createSnip>>,
		{ data?: BodyType<SnippertypesPostableSnipDTO> }
	> = (props) => {
		const { data } = props ?? {};

		return createSnip(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type CreateSnipMutationResult = NonNullable<
	Awaited<ReturnType<typeof createSnip>>
>;
export type CreateSnipMutationBody =
	| BodyType<SnippertypesPostableSnipDTO>
	| undefined;
export type CreateSnipMutationError = ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Create snip
 */
export const useCreateSnip = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createSnip>>,
		TError,
		{ data?: BodyType<SnippertypesPostableSnipDTO> },
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof createSnip>>,
	TError,
	{ data?: BodyType<SnippertypesPostableSnipDTO> },
	TContext
> => {
	return useMutation(getCreateSnipMutationOptions(options));
};
/**
 * Resolves a snip by id within the caller's organization and returns the stored relative URL components.
 * @summary Get snip
 */
export const getSnip = (
	{ id }: GetSnipPathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<GetSnip200>({
		url: `/api/v1/snips/${id}`,
		method: 'GET',
		signal,
	});
};

export const getGetSnipQueryKey = ({ id }: GetSnipPathParameters) => {
	return [`/api/v1/snips/${id}`] as const;
};

export const getGetSnipQueryOptions = <
	TData = Awaited<ReturnType<typeof getSnip>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ id }: GetSnipPathParameters,
	options?: {
		query?: UseQueryOptions<Awaited<ReturnType<typeof getSnip>>, TError, TData>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey = queryOptions?.queryKey ?? getGetSnipQueryKey({ id });

	const queryFn: QueryFunction<Awaited<ReturnType<typeof getSnip>>> = ({
		signal,
	}) => getSnip({ id }, signal);

	return {
		queryKey,
		queryFn,
		enabled: id !== null && id !== undefined,
		...queryOptions,
	} as UseQueryOptions<Awaited<ReturnType<typeof getSnip>>, TError, TData> & {
		queryKey: QueryKey;
	};
};

export type GetSnipQueryResult = NonNullable<
	Awaited<ReturnType<typeof getSnip>>
>;
export type GetSnipQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Get snip
 */

export function useGetSnip<
	TData = Awaited<ReturnType<typeof getSnip>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ id }: GetSnipPathParameters,
	options?: {
		query?: UseQueryOptions<Awaited<ReturnType<typeof getSnip>>, TError, TData>;
	},
): UseQueryResult<TData, TError> & { queryKey: QueryKey } {
	const queryOptions = getGetSnipQueryOptions({ id }, options);

	const query = useQuery(queryOptions) as UseQueryResult<TData, TError> & {
		queryKey: QueryKey;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Get snip
 */
export const invalidateGetSnip = async (
	queryClient: QueryClient,
	{ id }: GetSnipPathParameters,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getGetSnipQueryKey({ id }) },
		options,
	);

	return queryClient;
};
