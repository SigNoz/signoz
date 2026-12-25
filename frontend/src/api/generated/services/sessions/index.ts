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
	AuthorizeOAuthParams,
	AuthtypesOAuthErrorDTO,
	AuthtypesOAuthServerMetadataDTO,
	AuthtypesOAuthTokenDTO,
	AuthtypesPostableEmailPasswordSessionDTO,
	AuthtypesPostableRotateTokenDTO,
	CreateAuthCode201,
	CreateAuthCodePathParameters,
	CreateSessionByEmailPassword200,
	CreateSessionByGoogleCallback303,
	CreateSessionByOIDCCallback303,
	CreateSessionBySAMLCallback303,
	CreateSessionBySAMLCallbackBody,
	CreateSessionBySAMLCallbackParams,
	DeleteAuthRequest200,
	DeleteAuthRequestPathParameters,
	FormDataAuthtypesPostableOAuthRevocationDTO,
	FormDataAuthtypesPostableOAuthTokenDTO,
	GetAuthRequest200,
	GetAuthRequestPathParameters,
	GetSessionContext200,
	RenderErrorResponseDTO,
	RotateSession200,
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
 * Returns the OAuth authorization server metadata (RFC 8414).
 * @summary Get OAuth authorization server metadata
 */
export const getOAuthServerMetadata = (signal?: AbortSignal) => {
	return GeneratedAPIInstance<AuthtypesOAuthServerMetadataDTO>({
		url: `/.well-known/oauth-authorization-server`,
		method: 'GET',
		signal,
	});
};

export const getGetOAuthServerMetadataQueryKey = () => {
	const queryKey = [`/.well-known/oauth-authorization-server`] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof getOAuthServerMetadata>>,
		ErrorType<RenderErrorResponseDTO | AuthtypesOAuthErrorDTO>
	>;
};

export const getGetOAuthServerMetadataQueryOptions = <
	TData = Awaited<ReturnType<typeof getOAuthServerMetadata>>,
	TError = ErrorType<RenderErrorResponseDTO | AuthtypesOAuthErrorDTO>,
>(options?: {
	query?: Partial<
		UseQueryOptions<
			Awaited<ReturnType<typeof getOAuthServerMetadata>>,
			TError,
			TData
		>
	>;
}) => {
	const { query: queryOptions } = options ?? {};

	const queryKey = queryOptions?.queryKey ?? getGetOAuthServerMetadataQueryKey();

	const queryFn: QueryFunction<
		Awaited<ReturnType<typeof getOAuthServerMetadata>>
	> = ({ signal }) => getOAuthServerMetadata(signal);

	return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
		Awaited<ReturnType<typeof getOAuthServerMetadata>>,
		TError,
		TData
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getOAuthServerMetadata>>,
			TError
		>;
	};
};

export type GetOAuthServerMetadataQueryResult = NonNullable<
	Awaited<ReturnType<typeof getOAuthServerMetadata>>
>;
export type GetOAuthServerMetadataQueryError = ErrorType<
	RenderErrorResponseDTO | AuthtypesOAuthErrorDTO
>;

/**
 * Returns the OAuth authorization server metadata (RFC 8414).
 * @summary Get OAuth authorization server metadata
 */
export function useGetOAuthServerMetadata<
	TData = Awaited<ReturnType<typeof getOAuthServerMetadata>>,
	TError = ErrorType<RenderErrorResponseDTO | AuthtypesOAuthErrorDTO>,
>(
	options: {
		query: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof getOAuthServerMetadata>>,
				TError,
				TData
			>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof getOAuthServerMetadata>>,
					TError,
					Awaited<ReturnType<typeof getOAuthServerMetadata>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getOAuthServerMetadata>>,
		TError
	>;
};
/**
 * Returns the OAuth authorization server metadata (RFC 8414).
 * @summary Get OAuth authorization server metadata
 */
export function useGetOAuthServerMetadata<
	TData = Awaited<ReturnType<typeof getOAuthServerMetadata>>,
	TError = ErrorType<RenderErrorResponseDTO | AuthtypesOAuthErrorDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof getOAuthServerMetadata>>,
				TError,
				TData
			>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof getOAuthServerMetadata>>,
					TError,
					Awaited<ReturnType<typeof getOAuthServerMetadata>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getOAuthServerMetadata>>,
		TError
	>;
};
/**
 * Returns the OAuth authorization server metadata (RFC 8414).
 * @summary Get OAuth authorization server metadata
 */
export function useGetOAuthServerMetadata<
	TData = Awaited<ReturnType<typeof getOAuthServerMetadata>>,
	TError = ErrorType<RenderErrorResponseDTO | AuthtypesOAuthErrorDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof getOAuthServerMetadata>>,
				TError,
				TData
			>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getOAuthServerMetadata>>,
		TError
	>;
};
/**
 * Returns the OAuth authorization server metadata (RFC 8414).
 * @summary Get OAuth authorization server metadata
 */
export function useGetOAuthServerMetadata<
	TData = Awaited<ReturnType<typeof getOAuthServerMetadata>>,
	TError = ErrorType<RenderErrorResponseDTO | AuthtypesOAuthErrorDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof getOAuthServerMetadata>>,
				TError,
				TData
			>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getOAuthServerMetadata>>,
		TError
	>;
} {
	const queryOptions = getGetOAuthServerMetadataQueryOptions(options);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getOAuthServerMetadata>>,
			TError
		>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useGetOAuthServerMetadata} query
 */
export const invalidateGetOAuthServerMetadata = async (
	queryClient: QueryClient,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getGetOAuthServerMetadataQueryKey() },
		options,
	);

	return queryClient;
};

/**
 * Denies a pending OAuth auth request and returns the redirect URL with error=access_denied and the state (RFC 6749 §4.1.2.1). An auth request can be approved or denied only once.
 * @summary Deny OAuth auth request
 */
export const deleteAuthRequest = (
	{ id }: DeleteAuthRequestPathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<DeleteAuthRequest200>({
		url: `/api/v1/auth_requests/${id}`,
		method: 'DELETE',
		signal,
	});
};

export const getDeleteAuthRequestMutationKey = () =>
	['deleteAuthRequest'] as const;

export const getDeleteAuthRequestMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof deleteAuthRequest>>,
		TError,
		DeleteAuthRequestMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof deleteAuthRequest>>,
	TError,
	DeleteAuthRequestMutationVariables,
	TContext
> => {
	const mutationKey = getDeleteAuthRequestMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof deleteAuthRequest>>,
		DeleteAuthRequestMutationVariables
	> = (props) => {
		const { pathParams } = props ?? {};

		return deleteAuthRequest(pathParams);
	};

	return { mutationFn, ...mutationOptions };
};

export type DeleteAuthRequestMutationResult = NonNullable<
	Awaited<ReturnType<typeof deleteAuthRequest>>
>;

export type DeleteAuthRequestMutationError = ErrorType<RenderErrorResponseDTO>;
export type DeleteAuthRequestMutationVariables = {
	pathParams: DeleteAuthRequestPathParameters;
};

/**
 * Denies a pending OAuth auth request and returns the redirect URL with error=access_denied and the state (RFC 6749 §4.1.2.1). An auth request can be approved or denied only once.
 * @summary Deny OAuth auth request
 */
export const useDeleteAuthRequest = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof deleteAuthRequest>>,
			TError,
			DeleteAuthRequestMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof deleteAuthRequest>>,
	TError,
	DeleteAuthRequestMutationVariables,
	TContext
> => {
	return useMutation(getDeleteAuthRequestMutationOptions(options), queryClient);
};
/**
 * Returns a pending OAuth auth request and the auth client asking for access.
 * @summary Get OAuth auth request
 */
export const getAuthRequest = (
	{ id }: GetAuthRequestPathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<GetAuthRequest200>({
		url: `/api/v1/auth_requests/${id}`,
		method: 'GET',
		signal,
	});
};

export const getGetAuthRequestQueryKey = ({
	id,
}: GetAuthRequestPathParameters) => {
	const queryKey = [`/api/v1/auth_requests/${id}`] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof getAuthRequest>>,
		ErrorType<RenderErrorResponseDTO>
	>;
};

export const getGetAuthRequestQueryOptions = <
	TData = Awaited<ReturnType<typeof getAuthRequest>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ id }: GetAuthRequestPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getAuthRequest>>, TError, TData>
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey = queryOptions?.queryKey ?? getGetAuthRequestQueryKey({ id });

	const queryFn: QueryFunction<Awaited<ReturnType<typeof getAuthRequest>>> = ({
		signal,
	}) => getAuthRequest({ id }, signal);

	return {
		queryKey,
		queryFn,
		enabled: id !== null && id !== undefined,
		...queryOptions,
	} as UseQueryOptions<
		Awaited<ReturnType<typeof getAuthRequest>>,
		TError,
		TData
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getAuthRequest>>,
			TError
		>;
	};
};

export type GetAuthRequestQueryResult = NonNullable<
	Awaited<ReturnType<typeof getAuthRequest>>
>;
export type GetAuthRequestQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * Returns a pending OAuth auth request and the auth client asking for access.
 * @summary Get OAuth auth request
 */
export function useGetAuthRequest<
	TData = Awaited<ReturnType<typeof getAuthRequest>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetAuthRequestPathParameters,
	options: {
		query: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getAuthRequest>>, TError, TData>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof getAuthRequest>>,
					TError,
					Awaited<ReturnType<typeof getAuthRequest>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getAuthRequest>>,
		TError
	>;
};
/**
 * Returns a pending OAuth auth request and the auth client asking for access.
 * @summary Get OAuth auth request
 */
export function useGetAuthRequest<
	TData = Awaited<ReturnType<typeof getAuthRequest>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetAuthRequestPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getAuthRequest>>, TError, TData>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof getAuthRequest>>,
					TError,
					Awaited<ReturnType<typeof getAuthRequest>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getAuthRequest>>,
		TError
	>;
};
/**
 * Returns a pending OAuth auth request and the auth client asking for access.
 * @summary Get OAuth auth request
 */
export function useGetAuthRequest<
	TData = Awaited<ReturnType<typeof getAuthRequest>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetAuthRequestPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getAuthRequest>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getAuthRequest>>,
		TError
	>;
};
/**
 * Returns a pending OAuth auth request and the auth client asking for access.
 * @summary Get OAuth auth request
 */
export function useGetAuthRequest<
	TData = Awaited<ReturnType<typeof getAuthRequest>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ id }: GetAuthRequestPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getAuthRequest>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getAuthRequest>>,
		TError
	>;
} {
	const queryOptions = getGetAuthRequestQueryOptions({ id }, options);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getAuthRequest>>,
			TError
		>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useGetAuthRequest} query
 */
export const invalidateGetAuthRequest = async (
	queryClient: QueryClient,
	{ id }: GetAuthRequestPathParameters,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getGetAuthRequestQueryKey({ id }) },
		options,
	);

	return queryClient;
};

/**
 * Approves a pending OAuth auth request and returns the redirect URL with an auth code and the state. An auth request can be approved or denied only once.
 * @summary Approve OAuth auth request
 */
export const createAuthCode = (
	{ id }: CreateAuthCodePathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<CreateAuthCode201>({
		url: `/api/v1/auth_requests/${id}/codes`,
		method: 'POST',
		signal,
	});
};

export const getCreateAuthCodeMutationKey = () => ['createAuthCode'] as const;

export const getCreateAuthCodeMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createAuthCode>>,
		TError,
		CreateAuthCodeMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof createAuthCode>>,
	TError,
	CreateAuthCodeMutationVariables,
	TContext
> => {
	const mutationKey = getCreateAuthCodeMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof createAuthCode>>,
		CreateAuthCodeMutationVariables
	> = (props) => {
		const { pathParams } = props ?? {};

		return createAuthCode(pathParams);
	};

	return { mutationFn, ...mutationOptions };
};

export type CreateAuthCodeMutationResult = NonNullable<
	Awaited<ReturnType<typeof createAuthCode>>
>;

export type CreateAuthCodeMutationError = ErrorType<RenderErrorResponseDTO>;
export type CreateAuthCodeMutationVariables = {
	pathParams: CreateAuthCodePathParameters;
};

/**
 * Approves a pending OAuth auth request and returns the redirect URL with an auth code and the state. An auth request can be approved or denied only once.
 * @summary Approve OAuth auth request
 */
export const useCreateAuthCode = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof createAuthCode>>,
			TError,
			CreateAuthCodeMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof createAuthCode>>,
	TError,
	CreateAuthCodeMutationVariables,
	TContext
> => {
	return useMutation(getCreateAuthCodeMutationOptions(options), queryClient);
};
/**
 * This endpoint creates a session for a user using google callback
 * @summary Create session by google callback
 */
export const createSessionByGoogleCallback = (signal?: AbortSignal) => {
	return GeneratedAPIInstance<unknown>({
		url: `/api/v1/complete/google`,
		method: 'GET',
		signal,
	});
};

export const getCreateSessionByGoogleCallbackQueryKey = () => {
	const queryKey = [`/api/v1/complete/google`] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof createSessionByGoogleCallback>>,
		ErrorType<CreateSessionByGoogleCallback303 | RenderErrorResponseDTO>
	>;
};

export const getCreateSessionByGoogleCallbackQueryOptions = <
	TData = Awaited<ReturnType<typeof createSessionByGoogleCallback>>,
	TError = ErrorType<CreateSessionByGoogleCallback303 | RenderErrorResponseDTO>,
>(options?: {
	query?: Partial<
		UseQueryOptions<
			Awaited<ReturnType<typeof createSessionByGoogleCallback>>,
			TError,
			TData
		>
	>;
}) => {
	const { query: queryOptions } = options ?? {};

	const queryKey =
		queryOptions?.queryKey ?? getCreateSessionByGoogleCallbackQueryKey();

	const queryFn: QueryFunction<
		Awaited<ReturnType<typeof createSessionByGoogleCallback>>
	> = ({ signal }) => createSessionByGoogleCallback(signal);

	return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
		Awaited<ReturnType<typeof createSessionByGoogleCallback>>,
		TError,
		TData
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof createSessionByGoogleCallback>>,
			TError
		>;
	};
};

export type CreateSessionByGoogleCallbackQueryResult = NonNullable<
	Awaited<ReturnType<typeof createSessionByGoogleCallback>>
>;
export type CreateSessionByGoogleCallbackQueryError = ErrorType<
	CreateSessionByGoogleCallback303 | RenderErrorResponseDTO
>;

/**
 * This endpoint creates a session for a user using google callback
 * @summary Create session by google callback
 */
export function useCreateSessionByGoogleCallback<
	TData = Awaited<ReturnType<typeof createSessionByGoogleCallback>>,
	TError = ErrorType<CreateSessionByGoogleCallback303 | RenderErrorResponseDTO>,
>(
	options: {
		query: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof createSessionByGoogleCallback>>,
				TError,
				TData
			>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof createSessionByGoogleCallback>>,
					TError,
					Awaited<ReturnType<typeof createSessionByGoogleCallback>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof createSessionByGoogleCallback>>,
		TError
	>;
};
/**
 * This endpoint creates a session for a user using google callback
 * @summary Create session by google callback
 */
export function useCreateSessionByGoogleCallback<
	TData = Awaited<ReturnType<typeof createSessionByGoogleCallback>>,
	TError = ErrorType<CreateSessionByGoogleCallback303 | RenderErrorResponseDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof createSessionByGoogleCallback>>,
				TError,
				TData
			>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof createSessionByGoogleCallback>>,
					TError,
					Awaited<ReturnType<typeof createSessionByGoogleCallback>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof createSessionByGoogleCallback>>,
		TError
	>;
};
/**
 * This endpoint creates a session for a user using google callback
 * @summary Create session by google callback
 */
export function useCreateSessionByGoogleCallback<
	TData = Awaited<ReturnType<typeof createSessionByGoogleCallback>>,
	TError = ErrorType<CreateSessionByGoogleCallback303 | RenderErrorResponseDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof createSessionByGoogleCallback>>,
				TError,
				TData
			>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof createSessionByGoogleCallback>>,
		TError
	>;
};
/**
 * This endpoint creates a session for a user using google callback
 * @summary Create session by google callback
 */
export function useCreateSessionByGoogleCallback<
	TData = Awaited<ReturnType<typeof createSessionByGoogleCallback>>,
	TError = ErrorType<CreateSessionByGoogleCallback303 | RenderErrorResponseDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof createSessionByGoogleCallback>>,
				TError,
				TData
			>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof createSessionByGoogleCallback>>,
		TError
	>;
} {
	const queryOptions = getCreateSessionByGoogleCallbackQueryOptions(options);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof createSessionByGoogleCallback>>,
			TError
		>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useCreateSessionByGoogleCallback} query
 */
export const invalidateCreateSessionByGoogleCallback = async (
	queryClient: QueryClient,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getCreateSessionByGoogleCallbackQueryKey() },
		options,
	);

	return queryClient;
};

/**
 * This endpoint creates a session for a user using oidc callback
 * @summary Create session by oidc callback
 */
export const createSessionByOIDCCallback = (signal?: AbortSignal) => {
	return GeneratedAPIInstance<unknown>({
		url: `/api/v1/complete/oidc`,
		method: 'GET',
		signal,
	});
};

export const getCreateSessionByOIDCCallbackQueryKey = () => {
	const queryKey = [`/api/v1/complete/oidc`] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof createSessionByOIDCCallback>>,
		ErrorType<CreateSessionByOIDCCallback303 | RenderErrorResponseDTO>
	>;
};

export const getCreateSessionByOIDCCallbackQueryOptions = <
	TData = Awaited<ReturnType<typeof createSessionByOIDCCallback>>,
	TError = ErrorType<CreateSessionByOIDCCallback303 | RenderErrorResponseDTO>,
>(options?: {
	query?: Partial<
		UseQueryOptions<
			Awaited<ReturnType<typeof createSessionByOIDCCallback>>,
			TError,
			TData
		>
	>;
}) => {
	const { query: queryOptions } = options ?? {};

	const queryKey =
		queryOptions?.queryKey ?? getCreateSessionByOIDCCallbackQueryKey();

	const queryFn: QueryFunction<
		Awaited<ReturnType<typeof createSessionByOIDCCallback>>
	> = ({ signal }) => createSessionByOIDCCallback(signal);

	return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
		Awaited<ReturnType<typeof createSessionByOIDCCallback>>,
		TError,
		TData
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof createSessionByOIDCCallback>>,
			TError
		>;
	};
};

export type CreateSessionByOIDCCallbackQueryResult = NonNullable<
	Awaited<ReturnType<typeof createSessionByOIDCCallback>>
>;
export type CreateSessionByOIDCCallbackQueryError = ErrorType<
	CreateSessionByOIDCCallback303 | RenderErrorResponseDTO
>;

/**
 * This endpoint creates a session for a user using oidc callback
 * @summary Create session by oidc callback
 */
export function useCreateSessionByOIDCCallback<
	TData = Awaited<ReturnType<typeof createSessionByOIDCCallback>>,
	TError = ErrorType<CreateSessionByOIDCCallback303 | RenderErrorResponseDTO>,
>(
	options: {
		query: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof createSessionByOIDCCallback>>,
				TError,
				TData
			>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof createSessionByOIDCCallback>>,
					TError,
					Awaited<ReturnType<typeof createSessionByOIDCCallback>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof createSessionByOIDCCallback>>,
		TError
	>;
};
/**
 * This endpoint creates a session for a user using oidc callback
 * @summary Create session by oidc callback
 */
export function useCreateSessionByOIDCCallback<
	TData = Awaited<ReturnType<typeof createSessionByOIDCCallback>>,
	TError = ErrorType<CreateSessionByOIDCCallback303 | RenderErrorResponseDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof createSessionByOIDCCallback>>,
				TError,
				TData
			>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof createSessionByOIDCCallback>>,
					TError,
					Awaited<ReturnType<typeof createSessionByOIDCCallback>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof createSessionByOIDCCallback>>,
		TError
	>;
};
/**
 * This endpoint creates a session for a user using oidc callback
 * @summary Create session by oidc callback
 */
export function useCreateSessionByOIDCCallback<
	TData = Awaited<ReturnType<typeof createSessionByOIDCCallback>>,
	TError = ErrorType<CreateSessionByOIDCCallback303 | RenderErrorResponseDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof createSessionByOIDCCallback>>,
				TError,
				TData
			>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof createSessionByOIDCCallback>>,
		TError
	>;
};
/**
 * This endpoint creates a session for a user using oidc callback
 * @summary Create session by oidc callback
 */
export function useCreateSessionByOIDCCallback<
	TData = Awaited<ReturnType<typeof createSessionByOIDCCallback>>,
	TError = ErrorType<CreateSessionByOIDCCallback303 | RenderErrorResponseDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof createSessionByOIDCCallback>>,
				TError,
				TData
			>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof createSessionByOIDCCallback>>,
		TError
	>;
} {
	const queryOptions = getCreateSessionByOIDCCallbackQueryOptions(options);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof createSessionByOIDCCallback>>,
			TError
		>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useCreateSessionByOIDCCallback} query
 */
export const invalidateCreateSessionByOIDCCallback = async (
	queryClient: QueryClient,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getCreateSessionByOIDCCallbackQueryKey() },
		options,
	);

	return queryClient;
};

/**
 * This endpoint creates a session for a user using saml callback
 * @summary Create session by saml callback
 */
export const createSessionBySAMLCallback = (
	createSessionBySAMLCallbackBody?: BodyType<CreateSessionBySAMLCallbackBody>,
	params?: CreateSessionBySAMLCallbackParams,
	signal?: AbortSignal,
) => {
	const formUrlEncoded =
		createSessionBySAMLCallbackBody === undefined
			? undefined
			: (() => {
					const formUrlEncoded = new URLSearchParams();
					if (createSessionBySAMLCallbackBody?.RelayState !== undefined) {
						formUrlEncoded.append(
							`RelayState`,
							createSessionBySAMLCallbackBody.RelayState,
						);
					}
					if (createSessionBySAMLCallbackBody?.SAMLResponse !== undefined) {
						formUrlEncoded.append(
							`SAMLResponse`,
							createSessionBySAMLCallbackBody.SAMLResponse,
						);
					}
					return formUrlEncoded;
				})();

	return GeneratedAPIInstance<unknown>({
		url: `/api/v1/complete/saml`,
		method: 'POST',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
		data: formUrlEncoded,
		params,
		signal,
	});
};

export const getCreateSessionBySAMLCallbackMutationKey = () =>
	['createSessionBySAMLCallback'] as const;

export const getCreateSessionBySAMLCallbackMutationOptions = <
	TError = ErrorType<CreateSessionBySAMLCallback303 | RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createSessionBySAMLCallback>>,
		TError,
		CreateSessionBySAMLCallbackMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof createSessionBySAMLCallback>>,
	TError,
	CreateSessionBySAMLCallbackMutationVariables,
	TContext
> => {
	const mutationKey = getCreateSessionBySAMLCallbackMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof createSessionBySAMLCallback>>,
		CreateSessionBySAMLCallbackMutationVariables
	> = (props) => {
		const { data, params } = props ?? {};

		return createSessionBySAMLCallback(data, params);
	};

	return { mutationFn, ...mutationOptions };
};

export type CreateSessionBySAMLCallbackMutationResult = NonNullable<
	Awaited<ReturnType<typeof createSessionBySAMLCallback>>
>;
export type CreateSessionBySAMLCallbackMutationBody =
	| BodyType<CreateSessionBySAMLCallbackBody>
	| undefined;
export type CreateSessionBySAMLCallbackMutationError = ErrorType<
	CreateSessionBySAMLCallback303 | RenderErrorResponseDTO
>;
export type CreateSessionBySAMLCallbackMutationVariables = {
	data?: BodyType<CreateSessionBySAMLCallbackBody>;
	params?: CreateSessionBySAMLCallbackParams;
};

/**
 * This endpoint creates a session for a user using saml callback
 * @summary Create session by saml callback
 */
export const useCreateSessionBySAMLCallback = <
	TError = ErrorType<CreateSessionBySAMLCallback303 | RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof createSessionBySAMLCallback>>,
			TError,
			CreateSessionBySAMLCallbackMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof createSessionBySAMLCallback>>,
	TError,
	CreateSessionBySAMLCallbackMutationVariables,
	TContext
> => {
	return useMutation(
		getCreateSessionBySAMLCallbackMutationOptions(options),
		queryClient,
	);
};
/**
 * This endpoint deletes the session
 * @summary Delete session
 */
export const deleteSession = (signal?: AbortSignal) => {
	return GeneratedAPIInstance<void>({
		url: `/api/v2/sessions`,
		method: 'DELETE',
		signal,
	});
};

export const getDeleteSessionMutationKey = () => ['deleteSession'] as const;

export const getDeleteSessionMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof deleteSession>>,
		TError,
		void,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof deleteSession>>,
	TError,
	void,
	TContext
> => {
	const mutationKey = getDeleteSessionMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof deleteSession>>,
		void
	> = () => {
		return deleteSession();
	};

	return { mutationFn, ...mutationOptions };
};

export type DeleteSessionMutationResult = NonNullable<
	Awaited<ReturnType<typeof deleteSession>>
>;

export type DeleteSessionMutationError = ErrorType<RenderErrorResponseDTO>;

/**
 * This endpoint deletes the session
 * @summary Delete session
 */
export const useDeleteSession = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof deleteSession>>,
			TError,
			void,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof deleteSession>>,
	TError,
	void,
	TContext
> => {
	return useMutation(getDeleteSessionMutationOptions(options), queryClient);
};
/**
 * This endpoint returns the context for the session
 * @summary Get session context
 */
export const getSessionContext = (signal?: AbortSignal) => {
	return GeneratedAPIInstance<GetSessionContext200>({
		url: `/api/v2/sessions/context`,
		method: 'GET',
		signal,
	});
};

export const getGetSessionContextQueryKey = () => {
	const queryKey = [`/api/v2/sessions/context`] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof getSessionContext>>,
		ErrorType<RenderErrorResponseDTO>
	>;
};

export const getGetSessionContextQueryOptions = <
	TData = Awaited<ReturnType<typeof getSessionContext>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(options?: {
	query?: Partial<
		UseQueryOptions<Awaited<ReturnType<typeof getSessionContext>>, TError, TData>
	>;
}) => {
	const { query: queryOptions } = options ?? {};

	const queryKey = queryOptions?.queryKey ?? getGetSessionContextQueryKey();

	const queryFn: QueryFunction<
		Awaited<ReturnType<typeof getSessionContext>>
	> = ({ signal }) => getSessionContext(signal);

	return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
		Awaited<ReturnType<typeof getSessionContext>>,
		TError,
		TData
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getSessionContext>>,
			TError
		>;
	};
};

export type GetSessionContextQueryResult = NonNullable<
	Awaited<ReturnType<typeof getSessionContext>>
>;
export type GetSessionContextQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * This endpoint returns the context for the session
 * @summary Get session context
 */
export function useGetSessionContext<
	TData = Awaited<ReturnType<typeof getSessionContext>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	options: {
		query: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getSessionContext>>, TError, TData>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof getSessionContext>>,
					TError,
					Awaited<ReturnType<typeof getSessionContext>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getSessionContext>>,
		TError
	>;
};
/**
 * This endpoint returns the context for the session
 * @summary Get session context
 */
export function useGetSessionContext<
	TData = Awaited<ReturnType<typeof getSessionContext>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getSessionContext>>, TError, TData>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof getSessionContext>>,
					TError,
					Awaited<ReturnType<typeof getSessionContext>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getSessionContext>>,
		TError
	>;
};
/**
 * This endpoint returns the context for the session
 * @summary Get session context
 */
export function useGetSessionContext<
	TData = Awaited<ReturnType<typeof getSessionContext>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getSessionContext>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getSessionContext>>,
		TError
	>;
};
/**
 * This endpoint returns the context for the session
 * @summary Get session context
 */
export function useGetSessionContext<
	TData = Awaited<ReturnType<typeof getSessionContext>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getSessionContext>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getSessionContext>>,
		TError
	>;
} {
	const queryOptions = getGetSessionContextQueryOptions(options);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getSessionContext>>,
			TError
		>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useGetSessionContext} query
 */
export const invalidateGetSessionContext = async (
	queryClient: QueryClient,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getGetSessionContextQueryKey() },
		options,
	);

	return queryClient;
};

/**
 * This endpoint creates a session for a user using email and password.
 * @summary Create session by email and password
 */
export const createSessionByEmailPassword = (
	authtypesPostableEmailPasswordSessionDTO?: BodyType<AuthtypesPostableEmailPasswordSessionDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<CreateSessionByEmailPassword200>({
		url: `/api/v2/sessions/email_password`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: authtypesPostableEmailPasswordSessionDTO,
		signal,
	});
};

export const getCreateSessionByEmailPasswordMutationKey = () =>
	['createSessionByEmailPassword'] as const;

export const getCreateSessionByEmailPasswordMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createSessionByEmailPassword>>,
		TError,
		CreateSessionByEmailPasswordMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof createSessionByEmailPassword>>,
	TError,
	CreateSessionByEmailPasswordMutationVariables,
	TContext
> => {
	const mutationKey = getCreateSessionByEmailPasswordMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof createSessionByEmailPassword>>,
		CreateSessionByEmailPasswordMutationVariables
	> = (props) => {
		const { data } = props ?? {};

		return createSessionByEmailPassword(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type CreateSessionByEmailPasswordMutationResult = NonNullable<
	Awaited<ReturnType<typeof createSessionByEmailPassword>>
>;
export type CreateSessionByEmailPasswordMutationBody =
	| BodyType<AuthtypesPostableEmailPasswordSessionDTO>
	| undefined;
export type CreateSessionByEmailPasswordMutationError =
	ErrorType<RenderErrorResponseDTO>;
export type CreateSessionByEmailPasswordMutationVariables = {
	data?: BodyType<AuthtypesPostableEmailPasswordSessionDTO>;
};

/**
 * This endpoint creates a session for a user using email and password.
 * @summary Create session by email and password
 */
export const useCreateSessionByEmailPassword = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof createSessionByEmailPassword>>,
			TError,
			CreateSessionByEmailPasswordMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof createSessionByEmailPassword>>,
	TError,
	CreateSessionByEmailPasswordMutationVariables,
	TContext
> => {
	return useMutation(
		getCreateSessionByEmailPasswordMutationOptions(options),
		queryClient,
	);
};
/**
 * This endpoint rotates the session
 * @summary Rotate session
 */
export const rotateSession = (
	authtypesPostableRotateTokenDTO?: BodyType<AuthtypesPostableRotateTokenDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<RotateSession200>({
		url: `/api/v2/sessions/rotate`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: authtypesPostableRotateTokenDTO,
		signal,
	});
};

export const getRotateSessionMutationKey = () => ['rotateSession'] as const;

export const getRotateSessionMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof rotateSession>>,
		TError,
		RotateSessionMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof rotateSession>>,
	TError,
	RotateSessionMutationVariables,
	TContext
> => {
	const mutationKey = getRotateSessionMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof rotateSession>>,
		RotateSessionMutationVariables
	> = (props) => {
		const { data } = props ?? {};

		return rotateSession(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type RotateSessionMutationResult = NonNullable<
	Awaited<ReturnType<typeof rotateSession>>
>;
export type RotateSessionMutationBody =
	| BodyType<AuthtypesPostableRotateTokenDTO>
	| undefined;
export type RotateSessionMutationError = ErrorType<RenderErrorResponseDTO>;
export type RotateSessionMutationVariables = {
	data?: BodyType<AuthtypesPostableRotateTokenDTO>;
};

/**
 * This endpoint rotates the session
 * @summary Rotate session
 */
export const useRotateSession = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof rotateSession>>,
			TError,
			RotateSessionMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof rotateSession>>,
	TError,
	RotateSessionMutationVariables,
	TContext
> => {
	return useMutation(getRotateSessionMutationOptions(options), queryClient);
};
/**
 * Redirects the user to approve or deny the auth client's request for access. An unknown client or redirect URI returns 400 without redirecting; any other invalid parameter redirects to the redirect URI with error, error_description and state (RFC 6749 §4.1.2.1).
 * @summary Start the OAuth authorization code flow
 */
export const authorizeOAuth = (
	params: AuthorizeOAuthParams,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<unknown>({
		url: `/oauth/authorize`,
		method: 'GET',
		params,
		signal,
	});
};

export const getAuthorizeOAuthQueryKey = (params?: AuthorizeOAuthParams) => {
	const queryKey = [`/oauth/authorize`, ...(params ? [params] : [])] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof authorizeOAuth>>,
		ErrorType<void | AuthtypesOAuthErrorDTO | RenderErrorResponseDTO>
	>;
};

export const getAuthorizeOAuthQueryOptions = <
	TData = Awaited<ReturnType<typeof authorizeOAuth>>,
	TError = ErrorType<void | AuthtypesOAuthErrorDTO | RenderErrorResponseDTO>,
>(
	params: AuthorizeOAuthParams,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof authorizeOAuth>>, TError, TData>
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey = queryOptions?.queryKey ?? getAuthorizeOAuthQueryKey(params);

	const queryFn: QueryFunction<Awaited<ReturnType<typeof authorizeOAuth>>> = ({
		signal,
	}) => authorizeOAuth(params, signal);

	return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
		Awaited<ReturnType<typeof authorizeOAuth>>,
		TError,
		TData
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof authorizeOAuth>>,
			TError
		>;
	};
};

export type AuthorizeOAuthQueryResult = NonNullable<
	Awaited<ReturnType<typeof authorizeOAuth>>
>;
export type AuthorizeOAuthQueryError = ErrorType<
	void | AuthtypesOAuthErrorDTO | RenderErrorResponseDTO
>;

/**
 * Redirects the user to approve or deny the auth client's request for access. An unknown client or redirect URI returns 400 without redirecting; any other invalid parameter redirects to the redirect URI with error, error_description and state (RFC 6749 §4.1.2.1).
 * @summary Start the OAuth authorization code flow
 */
export function useAuthorizeOAuth<
	TData = Awaited<ReturnType<typeof authorizeOAuth>>,
	TError = ErrorType<void | AuthtypesOAuthErrorDTO | RenderErrorResponseDTO>,
>(
	params: AuthorizeOAuthParams,
	options: {
		query: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof authorizeOAuth>>, TError, TData>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof authorizeOAuth>>,
					TError,
					Awaited<ReturnType<typeof authorizeOAuth>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof authorizeOAuth>>,
		TError
	>;
};
/**
 * Redirects the user to approve or deny the auth client's request for access. An unknown client or redirect URI returns 400 without redirecting; any other invalid parameter redirects to the redirect URI with error, error_description and state (RFC 6749 §4.1.2.1).
 * @summary Start the OAuth authorization code flow
 */
export function useAuthorizeOAuth<
	TData = Awaited<ReturnType<typeof authorizeOAuth>>,
	TError = ErrorType<void | AuthtypesOAuthErrorDTO | RenderErrorResponseDTO>,
>(
	params: AuthorizeOAuthParams,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof authorizeOAuth>>, TError, TData>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof authorizeOAuth>>,
					TError,
					Awaited<ReturnType<typeof authorizeOAuth>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof authorizeOAuth>>,
		TError
	>;
};
/**
 * Redirects the user to approve or deny the auth client's request for access. An unknown client or redirect URI returns 400 without redirecting; any other invalid parameter redirects to the redirect URI with error, error_description and state (RFC 6749 §4.1.2.1).
 * @summary Start the OAuth authorization code flow
 */
export function useAuthorizeOAuth<
	TData = Awaited<ReturnType<typeof authorizeOAuth>>,
	TError = ErrorType<void | AuthtypesOAuthErrorDTO | RenderErrorResponseDTO>,
>(
	params: AuthorizeOAuthParams,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof authorizeOAuth>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof authorizeOAuth>>,
		TError
	>;
};
/**
 * Redirects the user to approve or deny the auth client's request for access. An unknown client or redirect URI returns 400 without redirecting; any other invalid parameter redirects to the redirect URI with error, error_description and state (RFC 6749 §4.1.2.1).
 * @summary Start the OAuth authorization code flow
 */
export function useAuthorizeOAuth<
	TData = Awaited<ReturnType<typeof authorizeOAuth>>,
	TError = ErrorType<void | AuthtypesOAuthErrorDTO | RenderErrorResponseDTO>,
>(
	params: AuthorizeOAuthParams,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof authorizeOAuth>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof authorizeOAuth>>,
		TError
	>;
} {
	const queryOptions = getAuthorizeOAuthQueryOptions(params, options);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof authorizeOAuth>>,
			TError
		>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useAuthorizeOAuth} query
 */
export const invalidateAuthorizeOAuth = async (
	queryClient: QueryClient,
	params: AuthorizeOAuthParams,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getAuthorizeOAuthQueryKey(params) },
		options,
	);

	return queryClient;
};

/**
 * Revokes an access or refresh token (RFC 7009). Responds 200 when the token does not exist and 400 when it was issued to another client.
 * @summary Revoke an OAuth token
 */
export const revokeOAuthToken = (
	formDataAuthtypesPostableOAuthRevocationDTO?: BodyType<FormDataAuthtypesPostableOAuthRevocationDTO>,
	signal?: AbortSignal,
) => {
	const formUrlEncoded =
		formDataAuthtypesPostableOAuthRevocationDTO === undefined
			? undefined
			: (() => {
					const formUrlEncoded = new URLSearchParams();
					if (formDataAuthtypesPostableOAuthRevocationDTO?.client_id !== undefined) {
						formUrlEncoded.append(
							`client_id`,
							formDataAuthtypesPostableOAuthRevocationDTO.client_id,
						);
					}
					if (formDataAuthtypesPostableOAuthRevocationDTO?.token !== undefined) {
						formUrlEncoded.append(
							`token`,
							formDataAuthtypesPostableOAuthRevocationDTO.token,
						);
					}
					if (
						formDataAuthtypesPostableOAuthRevocationDTO?.token_type_hint !== undefined
					) {
						formUrlEncoded.append(
							`token_type_hint`,
							formDataAuthtypesPostableOAuthRevocationDTO.token_type_hint,
						);
					}
					return formUrlEncoded;
				})();

	return GeneratedAPIInstance<void>({
		url: `/oauth/revoke`,
		method: 'POST',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
		data: formUrlEncoded,
		signal,
	});
};

export const getRevokeOAuthTokenMutationKey = () =>
	['revokeOAuthToken'] as const;

export const getRevokeOAuthTokenMutationOptions = <
	TError = ErrorType<AuthtypesOAuthErrorDTO | RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof revokeOAuthToken>>,
		TError,
		RevokeOAuthTokenMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof revokeOAuthToken>>,
	TError,
	RevokeOAuthTokenMutationVariables,
	TContext
> => {
	const mutationKey = getRevokeOAuthTokenMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof revokeOAuthToken>>,
		RevokeOAuthTokenMutationVariables
	> = (props) => {
		const { data } = props ?? {};

		return revokeOAuthToken(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type RevokeOAuthTokenMutationResult = NonNullable<
	Awaited<ReturnType<typeof revokeOAuthToken>>
>;
export type RevokeOAuthTokenMutationBody =
	| BodyType<FormDataAuthtypesPostableOAuthRevocationDTO>
	| undefined;
export type RevokeOAuthTokenMutationError = ErrorType<
	AuthtypesOAuthErrorDTO | RenderErrorResponseDTO
>;
export type RevokeOAuthTokenMutationVariables = {
	data?: BodyType<FormDataAuthtypesPostableOAuthRevocationDTO>;
};

/**
 * Revokes an access or refresh token (RFC 7009). Responds 200 when the token does not exist and 400 when it was issued to another client.
 * @summary Revoke an OAuth token
 */
export const useRevokeOAuthToken = <
	TError = ErrorType<AuthtypesOAuthErrorDTO | RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof revokeOAuthToken>>,
			TError,
			RevokeOAuthTokenMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof revokeOAuthToken>>,
	TError,
	RevokeOAuthTokenMutationVariables,
	TContext
> => {
	return useMutation(getRevokeOAuthTokenMutationOptions(options), queryClient);
};
/**
 * Exchanges an auth code or a refresh token for a new access token and refresh token.
 * @summary Create an OAuth token
 */
export const createOAuthToken = (
	formDataAuthtypesPostableOAuthTokenDTO?: BodyType<FormDataAuthtypesPostableOAuthTokenDTO>,
	signal?: AbortSignal,
) => {
	const formUrlEncoded =
		formDataAuthtypesPostableOAuthTokenDTO === undefined
			? undefined
			: (() => {
					const formUrlEncoded = new URLSearchParams();
					if (formDataAuthtypesPostableOAuthTokenDTO?.client_id !== undefined) {
						formUrlEncoded.append(
							`client_id`,
							formDataAuthtypesPostableOAuthTokenDTO.client_id,
						);
					}
					if (formDataAuthtypesPostableOAuthTokenDTO?.code !== undefined) {
						formUrlEncoded.append(
							`code`,
							formDataAuthtypesPostableOAuthTokenDTO.code,
						);
					}
					if (formDataAuthtypesPostableOAuthTokenDTO?.code_verifier !== undefined) {
						formUrlEncoded.append(
							`code_verifier`,
							formDataAuthtypesPostableOAuthTokenDTO.code_verifier,
						);
					}
					if (formDataAuthtypesPostableOAuthTokenDTO?.grant_type !== undefined) {
						formUrlEncoded.append(
							`grant_type`,
							formDataAuthtypesPostableOAuthTokenDTO.grant_type,
						);
					}
					if (formDataAuthtypesPostableOAuthTokenDTO?.redirect_uri !== undefined) {
						formUrlEncoded.append(
							`redirect_uri`,
							formDataAuthtypesPostableOAuthTokenDTO.redirect_uri,
						);
					}
					if (formDataAuthtypesPostableOAuthTokenDTO?.refresh_token !== undefined) {
						formUrlEncoded.append(
							`refresh_token`,
							formDataAuthtypesPostableOAuthTokenDTO.refresh_token,
						);
					}
					return formUrlEncoded;
				})();

	return GeneratedAPIInstance<AuthtypesOAuthTokenDTO>({
		url: `/oauth/token`,
		method: 'POST',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
		data: formUrlEncoded,
		signal,
	});
};

export const getCreateOAuthTokenMutationKey = () =>
	['createOAuthToken'] as const;

export const getCreateOAuthTokenMutationOptions = <
	TError = ErrorType<AuthtypesOAuthErrorDTO | RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createOAuthToken>>,
		TError,
		CreateOAuthTokenMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof createOAuthToken>>,
	TError,
	CreateOAuthTokenMutationVariables,
	TContext
> => {
	const mutationKey = getCreateOAuthTokenMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof createOAuthToken>>,
		CreateOAuthTokenMutationVariables
	> = (props) => {
		const { data } = props ?? {};

		return createOAuthToken(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type CreateOAuthTokenMutationResult = NonNullable<
	Awaited<ReturnType<typeof createOAuthToken>>
>;
export type CreateOAuthTokenMutationBody =
	| BodyType<FormDataAuthtypesPostableOAuthTokenDTO>
	| undefined;
export type CreateOAuthTokenMutationError = ErrorType<
	AuthtypesOAuthErrorDTO | RenderErrorResponseDTO
>;
export type CreateOAuthTokenMutationVariables = {
	data?: BodyType<FormDataAuthtypesPostableOAuthTokenDTO>;
};

/**
 * Exchanges an auth code or a refresh token for a new access token and refresh token.
 * @summary Create an OAuth token
 */
export const useCreateOAuthToken = <
	TError = ErrorType<AuthtypesOAuthErrorDTO | RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof createOAuthToken>>,
			TError,
			CreateOAuthTokenMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof createOAuthToken>>,
	TError,
	CreateOAuthTokenMutationVariables,
	TContext
> => {
	return useMutation(getCreateOAuthTokenMutationOptions(options), queryClient);
};
