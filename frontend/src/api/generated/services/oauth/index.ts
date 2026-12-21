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
	AuthorizeOAuthParams,
	AuthtypesOAuthErrorDTO,
	AuthtypesOAuthServerMetadataDTO,
	AuthtypesOAuthTokenDTO,
	FormDataAuthtypesPostableOAuthRevocationDTO,
	FormDataAuthtypesPostableOAuthTokenDTO,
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
 * Returns the RFC 8414 authorization server metadata, built from global.external_url including its path prefix.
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
	return [`/.well-known/oauth-authorization-server`] as const;
};

export const getGetOAuthServerMetadataQueryOptions = <
	TData = Awaited<ReturnType<typeof getOAuthServerMetadata>>,
	TError = ErrorType<RenderErrorResponseDTO | AuthtypesOAuthErrorDTO>,
>(options?: {
	query?: UseQueryOptions<
		Awaited<ReturnType<typeof getOAuthServerMetadata>>,
		TError,
		TData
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
	> & { queryKey: QueryKey };
};

export type GetOAuthServerMetadataQueryResult = NonNullable<
	Awaited<ReturnType<typeof getOAuthServerMetadata>>
>;
export type GetOAuthServerMetadataQueryError = ErrorType<
	RenderErrorResponseDTO | AuthtypesOAuthErrorDTO
>;

/**
 * @summary Get OAuth authorization server metadata
 */

export function useGetOAuthServerMetadata<
	TData = Awaited<ReturnType<typeof getOAuthServerMetadata>>,
	TError = ErrorType<RenderErrorResponseDTO | AuthtypesOAuthErrorDTO>,
>(options?: {
	query?: UseQueryOptions<
		Awaited<ReturnType<typeof getOAuthServerMetadata>>,
		TError,
		TData
	>;
}): UseQueryResult<TData, TError> & { queryKey: QueryKey } {
	const queryOptions = getGetOAuthServerMetadataQueryOptions(options);

	const query = useQuery(queryOptions) as UseQueryResult<TData, TError> & {
		queryKey: QueryKey;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Get OAuth authorization server metadata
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
 * Saves the authorization request and redirects to the consent page. An unknown client or redirect URI returns 400 without redirecting; any other invalid parameter redirects to the redirect URI with error, error_description and state (RFC 6749 §4.1.2.1).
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
	return [`/oauth/authorize`, ...(params ? [params] : [])] as const;
};

export const getAuthorizeOAuthQueryOptions = <
	TData = Awaited<ReturnType<typeof authorizeOAuth>>,
	TError = ErrorType<void | AuthtypesOAuthErrorDTO | RenderErrorResponseDTO>,
>(
	params: AuthorizeOAuthParams,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof authorizeOAuth>>,
			TError,
			TData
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
	> & { queryKey: QueryKey };
};

export type AuthorizeOAuthQueryResult = NonNullable<
	Awaited<ReturnType<typeof authorizeOAuth>>
>;
export type AuthorizeOAuthQueryError = ErrorType<
	void | AuthtypesOAuthErrorDTO | RenderErrorResponseDTO
>;

/**
 * @summary Start the OAuth authorization code flow
 */

export function useAuthorizeOAuth<
	TData = Awaited<ReturnType<typeof authorizeOAuth>>,
	TError = ErrorType<void | AuthtypesOAuthErrorDTO | RenderErrorResponseDTO>,
>(
	params: AuthorizeOAuthParams,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof authorizeOAuth>>,
			TError,
			TData
		>;
	},
): UseQueryResult<TData, TError> & { queryKey: QueryKey } {
	const queryOptions = getAuthorizeOAuthQueryOptions(params, options);

	const query = useQuery(queryOptions) as UseQueryResult<TData, TError> & {
		queryKey: QueryKey;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Start the OAuth authorization code flow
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
 * Revokes an access or refresh token (RFC 7009). Responds 200 whether or not the token existed.
 * @summary Revoke an OAuth token
 */
export const revokeOAuthToken = (
	formDataAuthtypesPostableOAuthRevocationDTO?: BodyType<FormDataAuthtypesPostableOAuthRevocationDTO>,
	signal?: AbortSignal,
) => {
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

	return GeneratedAPIInstance<void>({
		url: `/oauth/revoke`,
		method: 'POST',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
		data: formUrlEncoded,
		signal,
	});
};

export const getRevokeOAuthTokenMutationOptions = <
	TError = ErrorType<AuthtypesOAuthErrorDTO | RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof revokeOAuthToken>>,
		TError,
		{ data?: BodyType<FormDataAuthtypesPostableOAuthRevocationDTO> },
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof revokeOAuthToken>>,
	TError,
	{ data?: BodyType<FormDataAuthtypesPostableOAuthRevocationDTO> },
	TContext
> => {
	const mutationKey = ['revokeOAuthToken'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof revokeOAuthToken>>,
		{ data?: BodyType<FormDataAuthtypesPostableOAuthRevocationDTO> }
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

/**
 * @summary Revoke an OAuth token
 */
export const useRevokeOAuthToken = <
	TError = ErrorType<AuthtypesOAuthErrorDTO | RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof revokeOAuthToken>>,
		TError,
		{ data?: BodyType<FormDataAuthtypesPostableOAuthRevocationDTO> },
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof revokeOAuthToken>>,
	TError,
	{ data?: BodyType<FormDataAuthtypesPostableOAuthRevocationDTO> },
	TContext
> => {
	return useMutation(getRevokeOAuthTokenMutationOptions(options));
};
/**
 * Issues a token for the authorization_code grant (with PKCE S256) or rotates one for the refresh_token grant. Responses are never cached.
 * @summary Create an OAuth token
 */
export const createOAuthToken = (
	formDataAuthtypesPostableOAuthTokenDTO?: BodyType<FormDataAuthtypesPostableOAuthTokenDTO>,
	signal?: AbortSignal,
) => {
	const formUrlEncoded = new URLSearchParams();
	if (formDataAuthtypesPostableOAuthTokenDTO?.client_id !== undefined) {
		formUrlEncoded.append(
			`client_id`,
			formDataAuthtypesPostableOAuthTokenDTO.client_id,
		);
	}
	if (formDataAuthtypesPostableOAuthTokenDTO?.code !== undefined) {
		formUrlEncoded.append(`code`, formDataAuthtypesPostableOAuthTokenDTO.code);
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

	return GeneratedAPIInstance<AuthtypesOAuthTokenDTO>({
		url: `/oauth/token`,
		method: 'POST',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
		data: formUrlEncoded,
		signal,
	});
};

export const getCreateOAuthTokenMutationOptions = <
	TError = ErrorType<AuthtypesOAuthErrorDTO | RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createOAuthToken>>,
		TError,
		{ data?: BodyType<FormDataAuthtypesPostableOAuthTokenDTO> },
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof createOAuthToken>>,
	TError,
	{ data?: BodyType<FormDataAuthtypesPostableOAuthTokenDTO> },
	TContext
> => {
	const mutationKey = ['createOAuthToken'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof createOAuthToken>>,
		{ data?: BodyType<FormDataAuthtypesPostableOAuthTokenDTO> }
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

/**
 * @summary Create an OAuth token
 */
export const useCreateOAuthToken = <
	TError = ErrorType<AuthtypesOAuthErrorDTO | RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createOAuthToken>>,
		TError,
		{ data?: BodyType<FormDataAuthtypesPostableOAuthTokenDTO> },
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof createOAuthToken>>,
	TError,
	{ data?: BodyType<FormDataAuthtypesPostableOAuthTokenDTO> },
	TContext
> => {
	return useMutation(getCreateOAuthTokenMutationOptions(options));
};
