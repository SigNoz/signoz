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
	const queryKey = [
		`/api/v1/auth_clients`,
		...(params ? [params] : []),
	] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof listAuthClients>>,
		ErrorType<RenderErrorResponseDTO>
	>;
};

export const getListAuthClientsQueryOptions = <
	TData = Awaited<ReturnType<typeof listAuthClients>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListAuthClientsParams,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof listAuthClients>>, TError, TData>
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
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof listAuthClients>>,
			TError
		>;
	};
};

export type ListAuthClientsQueryResult = NonNullable<
	Awaited<ReturnType<typeof listAuthClients>>
>;
export type ListAuthClientsQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * Returns a page of the auth clients for an organisation. `query` is a filter expression over name, display_name, type, enabled, created_at and updated_at, for example `type = 'custom' AND enabled = true`; `sort`/`order` pick the ordering and `limit`/`offset` the page.
 * @summary List auth clients
 */
export function useListAuthClients<
	TData = Awaited<ReturnType<typeof listAuthClients>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params: undefined | ListAuthClientsParams,
	options: {
		query: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof listAuthClients>>, TError, TData>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof listAuthClients>>,
					TError,
					Awaited<ReturnType<typeof listAuthClients>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listAuthClients>>,
		TError
	>;
};
/**
 * Returns a page of the auth clients for an organisation. `query` is a filter expression over name, display_name, type, enabled, created_at and updated_at, for example `type = 'custom' AND enabled = true`; `sort`/`order` pick the ordering and `limit`/`offset` the page.
 * @summary List auth clients
 */
export function useListAuthClients<
	TData = Awaited<ReturnType<typeof listAuthClients>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListAuthClientsParams,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof listAuthClients>>, TError, TData>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof listAuthClients>>,
					TError,
					Awaited<ReturnType<typeof listAuthClients>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listAuthClients>>,
		TError
	>;
};
/**
 * Returns a page of the auth clients for an organisation. `query` is a filter expression over name, display_name, type, enabled, created_at and updated_at, for example `type = 'custom' AND enabled = true`; `sort`/`order` pick the ordering and `limit`/`offset` the page.
 * @summary List auth clients
 */
export function useListAuthClients<
	TData = Awaited<ReturnType<typeof listAuthClients>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListAuthClientsParams,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof listAuthClients>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listAuthClients>>,
		TError
	>;
};
/**
 * Returns a page of the auth clients for an organisation. `query` is a filter expression over name, display_name, type, enabled, created_at and updated_at, for example `type = 'custom' AND enabled = true`; `sort`/`order` pick the ordering and `limit`/`offset` the page.
 * @summary List auth clients
 */
export function useListAuthClients<
	TData = Awaited<ReturnType<typeof listAuthClients>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListAuthClientsParams,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof listAuthClients>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listAuthClients>>,
		TError
	>;
} {
	const queryOptions = getListAuthClientsQueryOptions(params, options);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof listAuthClients>>,
			TError
		>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useListAuthClients} query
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

export const getCreateAuthClientMutationKey = () =>
	['createAuthClient'] as const;

export const getCreateAuthClientMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createAuthClient>>,
		TError,
		CreateAuthClientMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof createAuthClient>>,
	TError,
	CreateAuthClientMutationVariables,
	TContext
> => {
	const mutationKey = getCreateAuthClientMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof createAuthClient>>,
		CreateAuthClientMutationVariables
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
export type CreateAuthClientMutationVariables = {
	data?: BodyType<AuthtypesPostableAuthClientDTO>;
};

/**
 * Creates a custom auth client in the organisation and returns its ID. SigNoz generates the `clientId`. Names must be unique in the organisation, and names starting with `signoz` are reserved for managed auth clients.
 * @summary Create auth client
 */
export const useCreateAuthClient = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof createAuthClient>>,
			TError,
			CreateAuthClientMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof createAuthClient>>,
	TError,
	CreateAuthClientMutationVariables,
	TContext
> => {
	return useMutation(getCreateAuthClientMutationOptions(options), queryClient);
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

export const getDeleteAuthClientMutationKey = () =>
	['deleteAuthClient'] as const;

export const getDeleteAuthClientMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof deleteAuthClient>>,
		TError,
		DeleteAuthClientMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof deleteAuthClient>>,
	TError,
	DeleteAuthClientMutationVariables,
	TContext
> => {
	const mutationKey = getDeleteAuthClientMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof deleteAuthClient>>,
		DeleteAuthClientMutationVariables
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
export type DeleteAuthClientMutationVariables = {
	pathParams: DeleteAuthClientPathParameters;
};

/**
 * Deletes a custom auth client. Managed auth clients cannot be deleted.
 * @summary Delete auth client
 */
export const useDeleteAuthClient = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof deleteAuthClient>>,
			TError,
			DeleteAuthClientMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof deleteAuthClient>>,
	TError,
	DeleteAuthClientMutationVariables,
	TContext
> => {
	return useMutation(getDeleteAuthClientMutationOptions(options), queryClient);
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
	const queryKey = [`/api/v1/auth_clients/${id}`] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof getAuthClient>>,
		ErrorType<RenderErrorResponseDTO>
	>;
};

export const getGetAuthClientQueryOptions = <
	TData = Awaited<ReturnType<typeof getAuthClient>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ id }: GetAuthClientPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getAuthClient>>, TError, TData>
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
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getAuthClient>>,
			TError
		>;
	};
};

export type GetAuthClientQueryResult = NonNullable<
	Awaited<ReturnType<typeof getAuthClient>>
>;
export type GetAuthClientQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * Returns an auth client of the organisation by ID.
 * @summary Get auth client by ID
 */
export function useGetAuthClient<
	TData = Awaited<ReturnType<typeof getAuthClient>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetAuthClientPathParameters,
	options: {
		query: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getAuthClient>>, TError, TData>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof getAuthClient>>,
					TError,
					Awaited<ReturnType<typeof getAuthClient>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getAuthClient>>, TError>;
};
/**
 * Returns an auth client of the organisation by ID.
 * @summary Get auth client by ID
 */
export function useGetAuthClient<
	TData = Awaited<ReturnType<typeof getAuthClient>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetAuthClientPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getAuthClient>>, TError, TData>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof getAuthClient>>,
					TError,
					Awaited<ReturnType<typeof getAuthClient>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getAuthClient>>, TError>;
};
/**
 * Returns an auth client of the organisation by ID.
 * @summary Get auth client by ID
 */
export function useGetAuthClient<
	TData = Awaited<ReturnType<typeof getAuthClient>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetAuthClientPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getAuthClient>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getAuthClient>>, TError>;
};
/**
 * Returns an auth client of the organisation by ID.
 * @summary Get auth client by ID
 */
export function useGetAuthClient<
	TData = Awaited<ReturnType<typeof getAuthClient>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ id }: GetAuthClientPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getAuthClient>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getAuthClient>>, TError>;
} {
	const queryOptions = getGetAuthClientQueryOptions({ id }, options);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getAuthClient>>,
			TError
		>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useGetAuthClient} query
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

export const getUpdateAuthClientMutationKey = () =>
	['updateAuthClient'] as const;

export const getUpdateAuthClientMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof updateAuthClient>>,
		TError,
		UpdateAuthClientMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof updateAuthClient>>,
	TError,
	UpdateAuthClientMutationVariables,
	TContext
> => {
	const mutationKey = getUpdateAuthClientMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof updateAuthClient>>,
		UpdateAuthClientMutationVariables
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
export type UpdateAuthClientMutationVariables = {
	pathParams: UpdateAuthClientPathParameters;
	data?: BodyType<AuthtypesUpdatableAuthClientDTO>;
};

/**
 * Updates a custom auth client. Only the fields sent change; `name` and `clientId` cannot change. Managed auth clients cannot be updated.
 * @summary Update auth client
 */
export const useUpdateAuthClient = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof updateAuthClient>>,
			TError,
			UpdateAuthClientMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof updateAuthClient>>,
	TError,
	UpdateAuthClientMutationVariables,
	TContext
> => {
	return useMutation(getUpdateAuthClientMutationOptions(options), queryClient);
};
