/**
 * ! Do not edit manually
 * * The file has been auto-generated using Orval for SigNoz
 * * regenerate with 'pnpm generate:api'
 * SigNoz
 */
import { useMutation, useQuery } from '@tanstack/react-query';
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
} from '@tanstack/react-query';

import type {
	AuthtypesPostableAuthClientDTO,
	AuthtypesUpdatableAuthClientDTO,
	CreateAuthClient201,
	DeleteAuthClientPathParameters,
	GetAuthClient200,
	GetAuthClientPathParameters,
	ListAuthClients200,
	ListAuthClientsParams,
	RenderErrorResponseDTO,
	UpdateAuthClientPathParameters,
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
 * Returns a page of the auth clients for an organisation. `query` is a filter expression over name, display_name, type, enabled, created_at and updated_at, for example `type = 'custom' AND enabled = true`; `sort`/`order` pick the ordering and `limit`/`offset` the page.
 * @summary List auth clients
 */
export const listAuthClients = (
	params?: ListAuthClientsParams,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<ListAuthClients200>({
		url: `/api/v1/auth_clients`,
		method: 'GET',
		params,
		signal,
	});
};

export const getListAuthClientsQueryKey = (params?: ListAuthClientsParams) => {
	return [`/api/v1/auth_clients`, ...(params ? [params] : [])] as const;
};

export const getListAuthClientsQueryOptions = <
	TData = Awaited<ReturnType<typeof listAuthClients>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListAuthClientsParams,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof listAuthClients>>,
			TError,
			TData
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey = queryOptions?.queryKey ?? getListAuthClientsQueryKey(params);

	const queryFn: QueryFunction<Awaited<ReturnType<typeof listAuthClients>>> = ({
		signal,
	}) => listAuthClients(params, signal);

	return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
		Awaited<ReturnType<typeof listAuthClients>>,
		TError,
		TData
	> & { queryKey: QueryKey };
};

export type ListAuthClientsQueryResult = NonNullable<
	Awaited<ReturnType<typeof listAuthClients>>
>;
export type ListAuthClientsQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * @summary List auth clients
 */

export function useListAuthClients<
	TData = Awaited<ReturnType<typeof listAuthClients>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListAuthClientsParams,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof listAuthClients>>,
			TError,
			TData
		>;
	},
): UseQueryResult<TData, TError> & { queryKey: QueryKey } {
	const queryOptions = getListAuthClientsQueryOptions(params, options);

	const query = useQuery(queryOptions) as UseQueryResult<TData, TError> & {
		queryKey: QueryKey;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary List auth clients
 */
export const invalidateListAuthClients = async (
	queryClient: QueryClient,
	params?: ListAuthClientsParams,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getListAuthClientsQueryKey(params) },
		options,
	);

	return queryClient;
};

/**
 * Creates a custom auth client in the organisation and returns its ID. SigNoz generates the `clientId`. Names must be unique in the organisation, and names starting with `signoz` are reserved for managed auth clients.
 * @summary Create auth client
 */
export const createAuthClient = (
	authtypesPostableAuthClientDTO?: BodyType<AuthtypesPostableAuthClientDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<CreateAuthClient201>({
		url: `/api/v1/auth_clients`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: authtypesPostableAuthClientDTO,
		signal,
	});
};

export const getCreateAuthClientMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createAuthClient>>,
		TError,
		{ data?: BodyType<AuthtypesPostableAuthClientDTO> },
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof createAuthClient>>,
	TError,
	{ data?: BodyType<AuthtypesPostableAuthClientDTO> },
	TContext
> => {
	const mutationKey = ['createAuthClient'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof createAuthClient>>,
		{ data?: BodyType<AuthtypesPostableAuthClientDTO> }
	> = (props) => {
		const { data } = props ?? {};

		return createAuthClient(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type CreateAuthClientMutationResult = NonNullable<
	Awaited<ReturnType<typeof createAuthClient>>
>;
export type CreateAuthClientMutationBody =
	| BodyType<AuthtypesPostableAuthClientDTO>
	| undefined;
export type CreateAuthClientMutationError = ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Create auth client
 */
export const useCreateAuthClient = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createAuthClient>>,
		TError,
		{ data?: BodyType<AuthtypesPostableAuthClientDTO> },
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof createAuthClient>>,
	TError,
	{ data?: BodyType<AuthtypesPostableAuthClientDTO> },
	TContext
> => {
	return useMutation(getCreateAuthClientMutationOptions(options));
};
/**
 * Deletes a custom auth client. Managed auth clients cannot be deleted.
 * @summary Delete auth client
 */
export const deleteAuthClient = (
	{ id }: DeleteAuthClientPathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<void>({
		url: `/api/v1/auth_clients/${id}`,
		method: 'DELETE',
		signal,
	});
};

export const getDeleteAuthClientMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof deleteAuthClient>>,
		TError,
		{ pathParams: DeleteAuthClientPathParameters },
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof deleteAuthClient>>,
	TError,
	{ pathParams: DeleteAuthClientPathParameters },
	TContext
> => {
	const mutationKey = ['deleteAuthClient'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof deleteAuthClient>>,
		{ pathParams: DeleteAuthClientPathParameters }
	> = (props) => {
		const { pathParams } = props ?? {};

		return deleteAuthClient(pathParams);
	};

	return { mutationFn, ...mutationOptions };
};

export type DeleteAuthClientMutationResult = NonNullable<
	Awaited<ReturnType<typeof deleteAuthClient>>
>;

export type DeleteAuthClientMutationError = ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Delete auth client
 */
export const useDeleteAuthClient = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof deleteAuthClient>>,
		TError,
		{ pathParams: DeleteAuthClientPathParameters },
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof deleteAuthClient>>,
	TError,
	{ pathParams: DeleteAuthClientPathParameters },
	TContext
> => {
	return useMutation(getDeleteAuthClientMutationOptions(options));
};
/**
 * Returns an auth client of the organisation by ID.
 * @summary Get auth client by ID
 */
export const getAuthClient = (
	{ id }: GetAuthClientPathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<GetAuthClient200>({
		url: `/api/v1/auth_clients/${id}`,
		method: 'GET',
		signal,
	});
};

export const getGetAuthClientQueryKey = ({
	id,
}: GetAuthClientPathParameters) => {
	return [`/api/v1/auth_clients/${id}`] as const;
};

export const getGetAuthClientQueryOptions = <
	TData = Awaited<ReturnType<typeof getAuthClient>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ id }: GetAuthClientPathParameters,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof getAuthClient>>,
			TError,
			TData
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey = queryOptions?.queryKey ?? getGetAuthClientQueryKey({ id });

	const queryFn: QueryFunction<Awaited<ReturnType<typeof getAuthClient>>> = ({
		signal,
	}) => getAuthClient({ id }, signal);

	return {
		queryKey,
		queryFn,
		enabled: id !== null && id !== undefined,
		...queryOptions,
	} as UseQueryOptions<
		Awaited<ReturnType<typeof getAuthClient>>,
		TError,
		TData
	> & { queryKey: QueryKey };
};

export type GetAuthClientQueryResult = NonNullable<
	Awaited<ReturnType<typeof getAuthClient>>
>;
export type GetAuthClientQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Get auth client by ID
 */

export function useGetAuthClient<
	TData = Awaited<ReturnType<typeof getAuthClient>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ id }: GetAuthClientPathParameters,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof getAuthClient>>,
			TError,
			TData
		>;
	},
): UseQueryResult<TData, TError> & { queryKey: QueryKey } {
	const queryOptions = getGetAuthClientQueryOptions({ id }, options);

	const query = useQuery(queryOptions) as UseQueryResult<TData, TError> & {
		queryKey: QueryKey;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Get auth client by ID
 */
export const invalidateGetAuthClient = async (
	queryClient: QueryClient,
	{ id }: GetAuthClientPathParameters,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getGetAuthClientQueryKey({ id }) },
		options,
	);

	return queryClient;
};

/**
 * Updates a custom auth client. Only the fields sent change; `name` and `clientId` cannot change. Managed auth clients cannot be updated.
 * @summary Update auth client
 */
export const updateAuthClient = (
	{ id }: UpdateAuthClientPathParameters,
	authtypesUpdatableAuthClientDTO?: BodyType<AuthtypesUpdatableAuthClientDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<void>({
		url: `/api/v1/auth_clients/${id}`,
		method: 'PUT',
		headers: { 'Content-Type': 'application/json' },
		data: authtypesUpdatableAuthClientDTO,
		signal,
	});
};

export const getUpdateAuthClientMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof updateAuthClient>>,
		TError,
		{
			pathParams: UpdateAuthClientPathParameters;
			data?: BodyType<AuthtypesUpdatableAuthClientDTO>;
		},
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof updateAuthClient>>,
	TError,
	{
		pathParams: UpdateAuthClientPathParameters;
		data?: BodyType<AuthtypesUpdatableAuthClientDTO>;
	},
	TContext
> => {
	const mutationKey = ['updateAuthClient'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof updateAuthClient>>,
		{
			pathParams: UpdateAuthClientPathParameters;
			data?: BodyType<AuthtypesUpdatableAuthClientDTO>;
		}
	> = (props) => {
		const { pathParams, data } = props ?? {};

		return updateAuthClient(pathParams, data);
	};

	return { mutationFn, ...mutationOptions };
};

export type UpdateAuthClientMutationResult = NonNullable<
	Awaited<ReturnType<typeof updateAuthClient>>
>;
export type UpdateAuthClientMutationBody =
	| BodyType<AuthtypesUpdatableAuthClientDTO>
	| undefined;
export type UpdateAuthClientMutationError = ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Update auth client
 */
export const useUpdateAuthClient = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof updateAuthClient>>,
		TError,
		{
			pathParams: UpdateAuthClientPathParameters;
			data?: BodyType<AuthtypesUpdatableAuthClientDTO>;
		},
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof updateAuthClient>>,
	TError,
	{
		pathParams: UpdateAuthClientPathParameters;
		data?: BodyType<AuthtypesUpdatableAuthClientDTO>;
	},
	TContext
> => {
	return useMutation(getUpdateAuthClientMutationOptions(options));
};
