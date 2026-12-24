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
	AgentCheckIn200,
	AgentCheckInDeprecated200,
	AgentCheckInDeprecatedPathParameters,
	AgentCheckInPathParameters,
	CloudintegrationtypesPostableAccountDTO,
	CloudintegrationtypesPostableAgentCheckInDTO,
	CloudintegrationtypesUpdatableAccountDTO,
	CloudintegrationtypesUpdatableServiceDTO,
	CreateAccount201,
	CreateAccountPathParameters,
	DisconnectAccountPathParameters,
	GetAccount200,
	GetAccountPathParameters,
	GetAccountService200,
	GetAccountServicePathParameters,
	GetConnectionCredentials200,
	GetConnectionCredentialsPathParameters,
	GetService200,
	GetServicePathParameters,
	ListAccountServicesMetadata200,
	ListAccountServicesMetadataPathParameters,
	ListAccounts200,
	ListAccountsPathParameters,
	ListServicesMetadata200,
	ListServicesMetadataPathParameters,
	RenderErrorResponseDTO,
	UpdateAccountPathParameters,
	UpdateServicePathParameters,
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
 * [Deprecated] This endpoint is called by the deployed agent to check in
 * @deprecated
 * @summary Agent check-in
 */
export const agentCheckInDeprecated = (
	{ cloudProvider }: AgentCheckInDeprecatedPathParameters,
	cloudintegrationtypesPostableAgentCheckInDTO?: BodyType<CloudintegrationtypesPostableAgentCheckInDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<AgentCheckInDeprecated200>({
		url: `/api/v1/cloud-integrations/${cloudProvider}/agent-check-in`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: cloudintegrationtypesPostableAgentCheckInDTO,
		signal,
	});
};

export const getAgentCheckInDeprecatedMutationKey = () =>
	['agentCheckInDeprecated'] as const;

export const getAgentCheckInDeprecatedMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof agentCheckInDeprecated>>,
		TError,
		AgentCheckInDeprecatedMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof agentCheckInDeprecated>>,
	TError,
	AgentCheckInDeprecatedMutationVariables,
	TContext
> => {
	const mutationKey = getAgentCheckInDeprecatedMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof agentCheckInDeprecated>>,
		AgentCheckInDeprecatedMutationVariables
	> = (props) => {
		const { pathParams, data } = props ?? {};

		return agentCheckInDeprecated(pathParams, data);
	};

	return { mutationFn, ...mutationOptions };
};

export type AgentCheckInDeprecatedMutationResult = NonNullable<
	Awaited<ReturnType<typeof agentCheckInDeprecated>>
>;
export type AgentCheckInDeprecatedMutationBody =
	| BodyType<CloudintegrationtypesPostableAgentCheckInDTO>
	| undefined;
export type AgentCheckInDeprecatedMutationError =
	ErrorType<RenderErrorResponseDTO>;
export type AgentCheckInDeprecatedMutationVariables = {
	pathParams: AgentCheckInDeprecatedPathParameters;
	data?: BodyType<CloudintegrationtypesPostableAgentCheckInDTO>;
};

/**
 * [Deprecated] This endpoint is called by the deployed agent to check in
 * @deprecated
 * @summary Agent check-in
 */
export const useAgentCheckInDeprecated = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof agentCheckInDeprecated>>,
			TError,
			AgentCheckInDeprecatedMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof agentCheckInDeprecated>>,
	TError,
	AgentCheckInDeprecatedMutationVariables,
	TContext
> => {
	return useMutation(
		getAgentCheckInDeprecatedMutationOptions(options),
		queryClient,
	);
};
/**
 * This endpoint lists the accounts for the specified cloud provider
 * @summary List accounts
 */
export const listAccounts = (
	{ cloudProvider }: ListAccountsPathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<ListAccounts200>({
		url: `/api/v1/cloud_integrations/${cloudProvider}/accounts`,
		method: 'GET',
		signal,
	});
};

export const getListAccountsQueryKey = ({
	cloudProvider,
}: ListAccountsPathParameters) => {
	const queryKey = [
		`/api/v1/cloud_integrations/${cloudProvider}/accounts`,
	] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof listAccounts>>,
		ErrorType<RenderErrorResponseDTO>
	>;
};

export const getListAccountsQueryOptions = <
	TData = Awaited<ReturnType<typeof listAccounts>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ cloudProvider }: ListAccountsPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof listAccounts>>, TError, TData>
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey =
		queryOptions?.queryKey ?? getListAccountsQueryKey({ cloudProvider });

	const queryFn: QueryFunction<Awaited<ReturnType<typeof listAccounts>>> = ({
		signal,
	}) => listAccounts({ cloudProvider }, signal);

	return {
		queryKey,
		queryFn,
		enabled: cloudProvider !== null && cloudProvider !== undefined,
		...queryOptions,
	} as UseQueryOptions<
		Awaited<ReturnType<typeof listAccounts>>,
		TError,
		TData
	> & {
		queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listAccounts>>, TError>;
	};
};

export type ListAccountsQueryResult = NonNullable<
	Awaited<ReturnType<typeof listAccounts>>
>;
export type ListAccountsQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * This endpoint lists the accounts for the specified cloud provider
 * @summary List accounts
 */
export function useListAccounts<
	TData = Awaited<ReturnType<typeof listAccounts>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: ListAccountsPathParameters,
	options: {
		query: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof listAccounts>>, TError, TData>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof listAccounts>>,
					TError,
					Awaited<ReturnType<typeof listAccounts>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listAccounts>>, TError>;
};
/**
 * This endpoint lists the accounts for the specified cloud provider
 * @summary List accounts
 */
export function useListAccounts<
	TData = Awaited<ReturnType<typeof listAccounts>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: ListAccountsPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof listAccounts>>, TError, TData>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof listAccounts>>,
					TError,
					Awaited<ReturnType<typeof listAccounts>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listAccounts>>, TError>;
};
/**
 * This endpoint lists the accounts for the specified cloud provider
 * @summary List accounts
 */
export function useListAccounts<
	TData = Awaited<ReturnType<typeof listAccounts>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: ListAccountsPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof listAccounts>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listAccounts>>, TError>;
};
/**
 * This endpoint lists the accounts for the specified cloud provider
 * @summary List accounts
 */
export function useListAccounts<
	TData = Awaited<ReturnType<typeof listAccounts>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ cloudProvider }: ListAccountsPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof listAccounts>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listAccounts>>, TError>;
} {
	const queryOptions = getListAccountsQueryOptions({ cloudProvider }, options);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof listAccounts>>, TError>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useListAccounts} query
 */
export const invalidateListAccounts = async (
	queryClient: QueryClient,
	{ cloudProvider }: ListAccountsPathParameters,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getListAccountsQueryKey({ cloudProvider }) },
		options,
	);

	return queryClient;
};

/**
 * This endpoint creates a new cloud integration account for the specified cloud provider
 * @summary Create account
 */
export const createAccount = (
	{ cloudProvider }: CreateAccountPathParameters,
	cloudintegrationtypesPostableAccountDTO?: BodyType<CloudintegrationtypesPostableAccountDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<CreateAccount201>({
		url: `/api/v1/cloud_integrations/${cloudProvider}/accounts`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: cloudintegrationtypesPostableAccountDTO,
		signal,
	});
};

export const getCreateAccountMutationKey = () => ['createAccount'] as const;

export const getCreateAccountMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createAccount>>,
		TError,
		CreateAccountMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof createAccount>>,
	TError,
	CreateAccountMutationVariables,
	TContext
> => {
	const mutationKey = getCreateAccountMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof createAccount>>,
		CreateAccountMutationVariables
	> = (props) => {
		const { pathParams, data } = props ?? {};

		return createAccount(pathParams, data);
	};

	return { mutationFn, ...mutationOptions };
};

export type CreateAccountMutationResult = NonNullable<
	Awaited<ReturnType<typeof createAccount>>
>;
export type CreateAccountMutationBody =
	| BodyType<CloudintegrationtypesPostableAccountDTO>
	| undefined;
export type CreateAccountMutationError = ErrorType<RenderErrorResponseDTO>;
export type CreateAccountMutationVariables = {
	pathParams: CreateAccountPathParameters;
	data?: BodyType<CloudintegrationtypesPostableAccountDTO>;
};

/**
 * This endpoint creates a new cloud integration account for the specified cloud provider
 * @summary Create account
 */
export const useCreateAccount = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof createAccount>>,
			TError,
			CreateAccountMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof createAccount>>,
	TError,
	CreateAccountMutationVariables,
	TContext
> => {
	return useMutation(getCreateAccountMutationOptions(options), queryClient);
};
/**
 * This endpoint disconnects an account for the specified cloud provider
 * @summary Disconnect account
 */
export const disconnectAccount = (
	{ cloudProvider, id }: DisconnectAccountPathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<void>({
		url: `/api/v1/cloud_integrations/${cloudProvider}/accounts/${id}`,
		method: 'DELETE',
		signal,
	});
};

export const getDisconnectAccountMutationKey = () =>
	['disconnectAccount'] as const;

export const getDisconnectAccountMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof disconnectAccount>>,
		TError,
		DisconnectAccountMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof disconnectAccount>>,
	TError,
	DisconnectAccountMutationVariables,
	TContext
> => {
	const mutationKey = getDisconnectAccountMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof disconnectAccount>>,
		DisconnectAccountMutationVariables
	> = (props) => {
		const { pathParams } = props ?? {};

		return disconnectAccount(pathParams);
	};

	return { mutationFn, ...mutationOptions };
};

export type DisconnectAccountMutationResult = NonNullable<
	Awaited<ReturnType<typeof disconnectAccount>>
>;

export type DisconnectAccountMutationError = ErrorType<RenderErrorResponseDTO>;
export type DisconnectAccountMutationVariables = {
	pathParams: DisconnectAccountPathParameters;
};

/**
 * This endpoint disconnects an account for the specified cloud provider
 * @summary Disconnect account
 */
export const useDisconnectAccount = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof disconnectAccount>>,
			TError,
			DisconnectAccountMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof disconnectAccount>>,
	TError,
	DisconnectAccountMutationVariables,
	TContext
> => {
	return useMutation(getDisconnectAccountMutationOptions(options), queryClient);
};
/**
 * This endpoint gets an account for the specified cloud provider
 * @summary Get account
 */
export const getAccount = (
	{ cloudProvider, id }: GetAccountPathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<GetAccount200>({
		url: `/api/v1/cloud_integrations/${cloudProvider}/accounts/${id}`,
		method: 'GET',
		signal,
	});
};

export const getGetAccountQueryKey = ({
	cloudProvider,
	id,
}: GetAccountPathParameters) => {
	const queryKey = [
		`/api/v1/cloud_integrations/${cloudProvider}/accounts/${id}`,
	] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof getAccount>>,
		ErrorType<RenderErrorResponseDTO>
	>;
};

export const getGetAccountQueryOptions = <
	TData = Awaited<ReturnType<typeof getAccount>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ cloudProvider, id }: GetAccountPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getAccount>>, TError, TData>
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey =
		queryOptions?.queryKey ?? getGetAccountQueryKey({ cloudProvider, id });

	const queryFn: QueryFunction<Awaited<ReturnType<typeof getAccount>>> = ({
		signal,
	}) => getAccount({ cloudProvider, id }, signal);

	return {
		queryKey,
		queryFn,
		enabled:
			cloudProvider !== null &&
			cloudProvider !== undefined &&
			id !== null &&
			id !== undefined,
		...queryOptions,
	} as UseQueryOptions<Awaited<ReturnType<typeof getAccount>>, TError, TData> & {
		queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getAccount>>, TError>;
	};
};

export type GetAccountQueryResult = NonNullable<
	Awaited<ReturnType<typeof getAccount>>
>;
export type GetAccountQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * This endpoint gets an account for the specified cloud provider
 * @summary Get account
 */
export function useGetAccount<
	TData = Awaited<ReturnType<typeof getAccount>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetAccountPathParameters,
	options: {
		query: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getAccount>>, TError, TData>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof getAccount>>,
					TError,
					Awaited<ReturnType<typeof getAccount>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getAccount>>, TError>;
};
/**
 * This endpoint gets an account for the specified cloud provider
 * @summary Get account
 */
export function useGetAccount<
	TData = Awaited<ReturnType<typeof getAccount>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetAccountPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getAccount>>, TError, TData>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof getAccount>>,
					TError,
					Awaited<ReturnType<typeof getAccount>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getAccount>>, TError>;
};
/**
 * This endpoint gets an account for the specified cloud provider
 * @summary Get account
 */
export function useGetAccount<
	TData = Awaited<ReturnType<typeof getAccount>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetAccountPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getAccount>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getAccount>>, TError>;
};
/**
 * This endpoint gets an account for the specified cloud provider
 * @summary Get account
 */
export function useGetAccount<
	TData = Awaited<ReturnType<typeof getAccount>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ cloudProvider, id }: GetAccountPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getAccount>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getAccount>>, TError>;
} {
	const queryOptions = getGetAccountQueryOptions({ cloudProvider, id }, options);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getAccount>>, TError>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useGetAccount} query
 */
export const invalidateGetAccount = async (
	queryClient: QueryClient,
	{ cloudProvider, id }: GetAccountPathParameters,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getGetAccountQueryKey({ cloudProvider, id }) },
		options,
	);

	return queryClient;
};

/**
 * This endpoint updates an account for the specified cloud provider
 * @summary Update account
 */
export const updateAccount = (
	{ cloudProvider, id }: UpdateAccountPathParameters,
	cloudintegrationtypesUpdatableAccountDTO?: BodyType<CloudintegrationtypesUpdatableAccountDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<void>({
		url: `/api/v1/cloud_integrations/${cloudProvider}/accounts/${id}`,
		method: 'PUT',
		headers: { 'Content-Type': 'application/json' },
		data: cloudintegrationtypesUpdatableAccountDTO,
		signal,
	});
};

export const getUpdateAccountMutationKey = () => ['updateAccount'] as const;

export const getUpdateAccountMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof updateAccount>>,
		TError,
		UpdateAccountMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof updateAccount>>,
	TError,
	UpdateAccountMutationVariables,
	TContext
> => {
	const mutationKey = getUpdateAccountMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof updateAccount>>,
		UpdateAccountMutationVariables
	> = (props) => {
		const { pathParams, data } = props ?? {};

		return updateAccount(pathParams, data);
	};

	return { mutationFn, ...mutationOptions };
};

export type UpdateAccountMutationResult = NonNullable<
	Awaited<ReturnType<typeof updateAccount>>
>;
export type UpdateAccountMutationBody =
	| BodyType<CloudintegrationtypesUpdatableAccountDTO>
	| undefined;
export type UpdateAccountMutationError = ErrorType<RenderErrorResponseDTO>;
export type UpdateAccountMutationVariables = {
	pathParams: UpdateAccountPathParameters;
	data?: BodyType<CloudintegrationtypesUpdatableAccountDTO>;
};

/**
 * This endpoint updates an account for the specified cloud provider
 * @summary Update account
 */
export const useUpdateAccount = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof updateAccount>>,
			TError,
			UpdateAccountMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof updateAccount>>,
	TError,
	UpdateAccountMutationVariables,
	TContext
> => {
	return useMutation(getUpdateAccountMutationOptions(options), queryClient);
};
/**
 * This endpoint lists the services metadata for the specified account and cloud provider
 * @summary List account services metadata
 */
export const listAccountServicesMetadata = (
	{ cloudProvider, id }: ListAccountServicesMetadataPathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<ListAccountServicesMetadata200>({
		url: `/api/v1/cloud_integrations/${cloudProvider}/accounts/${id}/services`,
		method: 'GET',
		signal,
	});
};

export const getListAccountServicesMetadataQueryKey = ({
	cloudProvider,
	id,
}: ListAccountServicesMetadataPathParameters) => {
	const queryKey = [
		`/api/v1/cloud_integrations/${cloudProvider}/accounts/${id}/services`,
	] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof listAccountServicesMetadata>>,
		ErrorType<RenderErrorResponseDTO>
	>;
};

export const getListAccountServicesMetadataQueryOptions = <
	TData = Awaited<ReturnType<typeof listAccountServicesMetadata>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ cloudProvider, id }: ListAccountServicesMetadataPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof listAccountServicesMetadata>>,
				TError,
				TData
			>
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey =
		queryOptions?.queryKey ??
		getListAccountServicesMetadataQueryKey({ cloudProvider, id });

	const queryFn: QueryFunction<
		Awaited<ReturnType<typeof listAccountServicesMetadata>>
	> = ({ signal }) => listAccountServicesMetadata({ cloudProvider, id }, signal);

	return {
		queryKey,
		queryFn,
		enabled:
			cloudProvider !== null &&
			cloudProvider !== undefined &&
			id !== null &&
			id !== undefined,
		...queryOptions,
	} as UseQueryOptions<
		Awaited<ReturnType<typeof listAccountServicesMetadata>>,
		TError,
		TData
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof listAccountServicesMetadata>>,
			TError
		>;
	};
};

export type ListAccountServicesMetadataQueryResult = NonNullable<
	Awaited<ReturnType<typeof listAccountServicesMetadata>>
>;
export type ListAccountServicesMetadataQueryError =
	ErrorType<RenderErrorResponseDTO>;

/**
 * This endpoint lists the services metadata for the specified account and cloud provider
 * @summary List account services metadata
 */
export function useListAccountServicesMetadata<
	TData = Awaited<ReturnType<typeof listAccountServicesMetadata>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: ListAccountServicesMetadataPathParameters,
	options: {
		query: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof listAccountServicesMetadata>>,
				TError,
				TData
			>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof listAccountServicesMetadata>>,
					TError,
					Awaited<ReturnType<typeof listAccountServicesMetadata>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listAccountServicesMetadata>>,
		TError
	>;
};
/**
 * This endpoint lists the services metadata for the specified account and cloud provider
 * @summary List account services metadata
 */
export function useListAccountServicesMetadata<
	TData = Awaited<ReturnType<typeof listAccountServicesMetadata>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: ListAccountServicesMetadataPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof listAccountServicesMetadata>>,
				TError,
				TData
			>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof listAccountServicesMetadata>>,
					TError,
					Awaited<ReturnType<typeof listAccountServicesMetadata>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listAccountServicesMetadata>>,
		TError
	>;
};
/**
 * This endpoint lists the services metadata for the specified account and cloud provider
 * @summary List account services metadata
 */
export function useListAccountServicesMetadata<
	TData = Awaited<ReturnType<typeof listAccountServicesMetadata>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: ListAccountServicesMetadataPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof listAccountServicesMetadata>>,
				TError,
				TData
			>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listAccountServicesMetadata>>,
		TError
	>;
};
/**
 * This endpoint lists the services metadata for the specified account and cloud provider
 * @summary List account services metadata
 */
export function useListAccountServicesMetadata<
	TData = Awaited<ReturnType<typeof listAccountServicesMetadata>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ cloudProvider, id }: ListAccountServicesMetadataPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof listAccountServicesMetadata>>,
				TError,
				TData
			>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listAccountServicesMetadata>>,
		TError
	>;
} {
	const queryOptions = getListAccountServicesMetadataQueryOptions(
		{ cloudProvider, id },
		options,
	);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof listAccountServicesMetadata>>,
			TError
		>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useListAccountServicesMetadata} query
 */
export const invalidateListAccountServicesMetadata = async (
	queryClient: QueryClient,
	{ cloudProvider, id }: ListAccountServicesMetadataPathParameters,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getListAccountServicesMetadataQueryKey({ cloudProvider, id }) },
		options,
	);

	return queryClient;
};

/**
 * This endpoint gets a service and its configuration for the specified cloud integration account
 * @summary Get service for account
 */
export const getAccountService = (
	{ cloudProvider, id, serviceId }: GetAccountServicePathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<GetAccountService200>({
		url: `/api/v1/cloud_integrations/${cloudProvider}/accounts/${id}/services/${serviceId}`,
		method: 'GET',
		signal,
	});
};

export const getGetAccountServiceQueryKey = ({
	cloudProvider,
	id,
	serviceId,
}: GetAccountServicePathParameters) => {
	const queryKey = [
		`/api/v1/cloud_integrations/${cloudProvider}/accounts/${id}/services/${serviceId}`,
	] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof getAccountService>>,
		ErrorType<RenderErrorResponseDTO>
	>;
};

export const getGetAccountServiceQueryOptions = <
	TData = Awaited<ReturnType<typeof getAccountService>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ cloudProvider, id, serviceId }: GetAccountServicePathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getAccountService>>, TError, TData>
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey =
		queryOptions?.queryKey ??
		getGetAccountServiceQueryKey({ cloudProvider, id, serviceId });

	const queryFn: QueryFunction<
		Awaited<ReturnType<typeof getAccountService>>
	> = ({ signal }) =>
		getAccountService({ cloudProvider, id, serviceId }, signal);

	return {
		queryKey,
		queryFn,
		enabled:
			cloudProvider !== null &&
			cloudProvider !== undefined &&
			id !== null &&
			id !== undefined &&
			serviceId !== null &&
			serviceId !== undefined,
		...queryOptions,
	} as UseQueryOptions<
		Awaited<ReturnType<typeof getAccountService>>,
		TError,
		TData
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getAccountService>>,
			TError
		>;
	};
};

export type GetAccountServiceQueryResult = NonNullable<
	Awaited<ReturnType<typeof getAccountService>>
>;
export type GetAccountServiceQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * This endpoint gets a service and its configuration for the specified cloud integration account
 * @summary Get service for account
 */
export function useGetAccountService<
	TData = Awaited<ReturnType<typeof getAccountService>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetAccountServicePathParameters,
	options: {
		query: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getAccountService>>, TError, TData>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof getAccountService>>,
					TError,
					Awaited<ReturnType<typeof getAccountService>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getAccountService>>,
		TError
	>;
};
/**
 * This endpoint gets a service and its configuration for the specified cloud integration account
 * @summary Get service for account
 */
export function useGetAccountService<
	TData = Awaited<ReturnType<typeof getAccountService>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetAccountServicePathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getAccountService>>, TError, TData>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof getAccountService>>,
					TError,
					Awaited<ReturnType<typeof getAccountService>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getAccountService>>,
		TError
	>;
};
/**
 * This endpoint gets a service and its configuration for the specified cloud integration account
 * @summary Get service for account
 */
export function useGetAccountService<
	TData = Awaited<ReturnType<typeof getAccountService>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetAccountServicePathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getAccountService>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getAccountService>>,
		TError
	>;
};
/**
 * This endpoint gets a service and its configuration for the specified cloud integration account
 * @summary Get service for account
 */
export function useGetAccountService<
	TData = Awaited<ReturnType<typeof getAccountService>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ cloudProvider, id, serviceId }: GetAccountServicePathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getAccountService>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getAccountService>>,
		TError
	>;
} {
	const queryOptions = getGetAccountServiceQueryOptions(
		{ cloudProvider, id, serviceId },
		options,
	);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getAccountService>>,
			TError
		>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useGetAccountService} query
 */
export const invalidateGetAccountService = async (
	queryClient: QueryClient,
	{ cloudProvider, id, serviceId }: GetAccountServicePathParameters,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getGetAccountServiceQueryKey({ cloudProvider, id, serviceId }) },
		options,
	);

	return queryClient;
};

/**
 * This endpoint updates a service for the specified cloud provider
 * @summary Update service
 */
export const updateService = (
	{ cloudProvider, id, serviceId }: UpdateServicePathParameters,
	cloudintegrationtypesUpdatableServiceDTO?: BodyType<CloudintegrationtypesUpdatableServiceDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<void>({
		url: `/api/v1/cloud_integrations/${cloudProvider}/accounts/${id}/services/${serviceId}`,
		method: 'PUT',
		headers: { 'Content-Type': 'application/json' },
		data: cloudintegrationtypesUpdatableServiceDTO,
		signal,
	});
};

export const getUpdateServiceMutationKey = () => ['updateService'] as const;

export const getUpdateServiceMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof updateService>>,
		TError,
		UpdateServiceMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof updateService>>,
	TError,
	UpdateServiceMutationVariables,
	TContext
> => {
	const mutationKey = getUpdateServiceMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof updateService>>,
		UpdateServiceMutationVariables
	> = (props) => {
		const { pathParams, data } = props ?? {};

		return updateService(pathParams, data);
	};

	return { mutationFn, ...mutationOptions };
};

export type UpdateServiceMutationResult = NonNullable<
	Awaited<ReturnType<typeof updateService>>
>;
export type UpdateServiceMutationBody =
	| BodyType<CloudintegrationtypesUpdatableServiceDTO>
	| undefined;
export type UpdateServiceMutationError = ErrorType<RenderErrorResponseDTO>;
export type UpdateServiceMutationVariables = {
	pathParams: UpdateServicePathParameters;
	data?: BodyType<CloudintegrationtypesUpdatableServiceDTO>;
};

/**
 * This endpoint updates a service for the specified cloud provider
 * @summary Update service
 */
export const useUpdateService = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof updateService>>,
			TError,
			UpdateServiceMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof updateService>>,
	TError,
	UpdateServiceMutationVariables,
	TContext
> => {
	return useMutation(getUpdateServiceMutationOptions(options), queryClient);
};
/**
 * This endpoint is called by the deployed agent to check in
 * @summary Agent check-in
 */
export const agentCheckIn = (
	{ cloudProvider }: AgentCheckInPathParameters,
	cloudintegrationtypesPostableAgentCheckInDTO?: BodyType<CloudintegrationtypesPostableAgentCheckInDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<AgentCheckIn200>({
		url: `/api/v1/cloud_integrations/${cloudProvider}/accounts/check_in`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: cloudintegrationtypesPostableAgentCheckInDTO,
		signal,
	});
};

export const getAgentCheckInMutationKey = () => ['agentCheckIn'] as const;

export const getAgentCheckInMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof agentCheckIn>>,
		TError,
		AgentCheckInMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof agentCheckIn>>,
	TError,
	AgentCheckInMutationVariables,
	TContext
> => {
	const mutationKey = getAgentCheckInMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof agentCheckIn>>,
		AgentCheckInMutationVariables
	> = (props) => {
		const { pathParams, data } = props ?? {};

		return agentCheckIn(pathParams, data);
	};

	return { mutationFn, ...mutationOptions };
};

export type AgentCheckInMutationResult = NonNullable<
	Awaited<ReturnType<typeof agentCheckIn>>
>;
export type AgentCheckInMutationBody =
	| BodyType<CloudintegrationtypesPostableAgentCheckInDTO>
	| undefined;
export type AgentCheckInMutationError = ErrorType<RenderErrorResponseDTO>;
export type AgentCheckInMutationVariables = {
	pathParams: AgentCheckInPathParameters;
	data?: BodyType<CloudintegrationtypesPostableAgentCheckInDTO>;
};

/**
 * This endpoint is called by the deployed agent to check in
 * @summary Agent check-in
 */
export const useAgentCheckIn = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof agentCheckIn>>,
			TError,
			AgentCheckInMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof agentCheckIn>>,
	TError,
	AgentCheckInMutationVariables,
	TContext
> => {
	return useMutation(getAgentCheckInMutationOptions(options), queryClient);
};
/**
 * This endpoint retrieves the connection credentials required for integration
 * @summary Get connection credentials
 */
export const getConnectionCredentials = (
	{ cloudProvider }: GetConnectionCredentialsPathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<GetConnectionCredentials200>({
		url: `/api/v1/cloud_integrations/${cloudProvider}/credentials`,
		method: 'GET',
		signal,
	});
};

export const getGetConnectionCredentialsQueryKey = ({
	cloudProvider,
}: GetConnectionCredentialsPathParameters) => {
	const queryKey = [
		`/api/v1/cloud_integrations/${cloudProvider}/credentials`,
	] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof getConnectionCredentials>>,
		ErrorType<RenderErrorResponseDTO>
	>;
};

export const getGetConnectionCredentialsQueryOptions = <
	TData = Awaited<ReturnType<typeof getConnectionCredentials>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ cloudProvider }: GetConnectionCredentialsPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof getConnectionCredentials>>,
				TError,
				TData
			>
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey =
		queryOptions?.queryKey ??
		getGetConnectionCredentialsQueryKey({ cloudProvider });

	const queryFn: QueryFunction<
		Awaited<ReturnType<typeof getConnectionCredentials>>
	> = ({ signal }) => getConnectionCredentials({ cloudProvider }, signal);

	return {
		queryKey,
		queryFn,
		enabled: cloudProvider !== null && cloudProvider !== undefined,
		...queryOptions,
	} as UseQueryOptions<
		Awaited<ReturnType<typeof getConnectionCredentials>>,
		TError,
		TData
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getConnectionCredentials>>,
			TError
		>;
	};
};

export type GetConnectionCredentialsQueryResult = NonNullable<
	Awaited<ReturnType<typeof getConnectionCredentials>>
>;
export type GetConnectionCredentialsQueryError =
	ErrorType<RenderErrorResponseDTO>;

/**
 * This endpoint retrieves the connection credentials required for integration
 * @summary Get connection credentials
 */
export function useGetConnectionCredentials<
	TData = Awaited<ReturnType<typeof getConnectionCredentials>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetConnectionCredentialsPathParameters,
	options: {
		query: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof getConnectionCredentials>>,
				TError,
				TData
			>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof getConnectionCredentials>>,
					TError,
					Awaited<ReturnType<typeof getConnectionCredentials>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getConnectionCredentials>>,
		TError
	>;
};
/**
 * This endpoint retrieves the connection credentials required for integration
 * @summary Get connection credentials
 */
export function useGetConnectionCredentials<
	TData = Awaited<ReturnType<typeof getConnectionCredentials>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetConnectionCredentialsPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof getConnectionCredentials>>,
				TError,
				TData
			>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof getConnectionCredentials>>,
					TError,
					Awaited<ReturnType<typeof getConnectionCredentials>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getConnectionCredentials>>,
		TError
	>;
};
/**
 * This endpoint retrieves the connection credentials required for integration
 * @summary Get connection credentials
 */
export function useGetConnectionCredentials<
	TData = Awaited<ReturnType<typeof getConnectionCredentials>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetConnectionCredentialsPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof getConnectionCredentials>>,
				TError,
				TData
			>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getConnectionCredentials>>,
		TError
	>;
};
/**
 * This endpoint retrieves the connection credentials required for integration
 * @summary Get connection credentials
 */
export function useGetConnectionCredentials<
	TData = Awaited<ReturnType<typeof getConnectionCredentials>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ cloudProvider }: GetConnectionCredentialsPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof getConnectionCredentials>>,
				TError,
				TData
			>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getConnectionCredentials>>,
		TError
	>;
} {
	const queryOptions = getGetConnectionCredentialsQueryOptions(
		{ cloudProvider },
		options,
	);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getConnectionCredentials>>,
			TError
		>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useGetConnectionCredentials} query
 */
export const invalidateGetConnectionCredentials = async (
	queryClient: QueryClient,
	{ cloudProvider }: GetConnectionCredentialsPathParameters,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getGetConnectionCredentialsQueryKey({ cloudProvider }) },
		options,
	);

	return queryClient;
};

/**
 * This endpoint lists the services metadata for the specified cloud provider, without any account context.
 * @summary List services metadata
 */
export const listServicesMetadata = (
	{ cloudProvider }: ListServicesMetadataPathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<ListServicesMetadata200>({
		url: `/api/v1/cloud_integrations/${cloudProvider}/services`,
		method: 'GET',
		signal,
	});
};

export const getListServicesMetadataQueryKey = ({
	cloudProvider,
}: ListServicesMetadataPathParameters) => {
	const queryKey = [
		`/api/v1/cloud_integrations/${cloudProvider}/services`,
	] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof listServicesMetadata>>,
		ErrorType<RenderErrorResponseDTO>
	>;
};

export const getListServicesMetadataQueryOptions = <
	TData = Awaited<ReturnType<typeof listServicesMetadata>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ cloudProvider }: ListServicesMetadataPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof listServicesMetadata>>,
				TError,
				TData
			>
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey =
		queryOptions?.queryKey ?? getListServicesMetadataQueryKey({ cloudProvider });

	const queryFn: QueryFunction<
		Awaited<ReturnType<typeof listServicesMetadata>>
	> = ({ signal }) => listServicesMetadata({ cloudProvider }, signal);

	return {
		queryKey,
		queryFn,
		enabled: cloudProvider !== null && cloudProvider !== undefined,
		...queryOptions,
	} as UseQueryOptions<
		Awaited<ReturnType<typeof listServicesMetadata>>,
		TError,
		TData
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof listServicesMetadata>>,
			TError
		>;
	};
};

export type ListServicesMetadataQueryResult = NonNullable<
	Awaited<ReturnType<typeof listServicesMetadata>>
>;
export type ListServicesMetadataQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * This endpoint lists the services metadata for the specified cloud provider, without any account context.
 * @summary List services metadata
 */
export function useListServicesMetadata<
	TData = Awaited<ReturnType<typeof listServicesMetadata>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: ListServicesMetadataPathParameters,
	options: {
		query: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof listServicesMetadata>>,
				TError,
				TData
			>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof listServicesMetadata>>,
					TError,
					Awaited<ReturnType<typeof listServicesMetadata>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listServicesMetadata>>,
		TError
	>;
};
/**
 * This endpoint lists the services metadata for the specified cloud provider, without any account context.
 * @summary List services metadata
 */
export function useListServicesMetadata<
	TData = Awaited<ReturnType<typeof listServicesMetadata>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: ListServicesMetadataPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof listServicesMetadata>>,
				TError,
				TData
			>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof listServicesMetadata>>,
					TError,
					Awaited<ReturnType<typeof listServicesMetadata>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listServicesMetadata>>,
		TError
	>;
};
/**
 * This endpoint lists the services metadata for the specified cloud provider, without any account context.
 * @summary List services metadata
 */
export function useListServicesMetadata<
	TData = Awaited<ReturnType<typeof listServicesMetadata>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: ListServicesMetadataPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof listServicesMetadata>>,
				TError,
				TData
			>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listServicesMetadata>>,
		TError
	>;
};
/**
 * This endpoint lists the services metadata for the specified cloud provider, without any account context.
 * @summary List services metadata
 */
export function useListServicesMetadata<
	TData = Awaited<ReturnType<typeof listServicesMetadata>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ cloudProvider }: ListServicesMetadataPathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof listServicesMetadata>>,
				TError,
				TData
			>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listServicesMetadata>>,
		TError
	>;
} {
	const queryOptions = getListServicesMetadataQueryOptions(
		{ cloudProvider },
		options,
	);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof listServicesMetadata>>,
			TError
		>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useListServicesMetadata} query
 */
export const invalidateListServicesMetadata = async (
	queryClient: QueryClient,
	{ cloudProvider }: ListServicesMetadataPathParameters,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getListServicesMetadataQueryKey({ cloudProvider }) },
		options,
	);

	return queryClient;
};

/**
 * This endpoint gets a service definition for the specified cloud provider, without any account context.
 * @summary Get service
 */
export const getService = (
	{ cloudProvider, serviceId }: GetServicePathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<GetService200>({
		url: `/api/v1/cloud_integrations/${cloudProvider}/services/${serviceId}`,
		method: 'GET',
		signal,
	});
};

export const getGetServiceQueryKey = ({
	cloudProvider,
	serviceId,
}: GetServicePathParameters) => {
	const queryKey = [
		`/api/v1/cloud_integrations/${cloudProvider}/services/${serviceId}`,
	] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof getService>>,
		ErrorType<RenderErrorResponseDTO>
	>;
};

export const getGetServiceQueryOptions = <
	TData = Awaited<ReturnType<typeof getService>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ cloudProvider, serviceId }: GetServicePathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getService>>, TError, TData>
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey =
		queryOptions?.queryKey ?? getGetServiceQueryKey({ cloudProvider, serviceId });

	const queryFn: QueryFunction<Awaited<ReturnType<typeof getService>>> = ({
		signal,
	}) => getService({ cloudProvider, serviceId }, signal);

	return {
		queryKey,
		queryFn,
		enabled:
			cloudProvider !== null &&
			cloudProvider !== undefined &&
			serviceId !== null &&
			serviceId !== undefined,
		...queryOptions,
	} as UseQueryOptions<Awaited<ReturnType<typeof getService>>, TError, TData> & {
		queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getService>>, TError>;
	};
};

export type GetServiceQueryResult = NonNullable<
	Awaited<ReturnType<typeof getService>>
>;
export type GetServiceQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * This endpoint gets a service definition for the specified cloud provider, without any account context.
 * @summary Get service
 */
export function useGetService<
	TData = Awaited<ReturnType<typeof getService>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetServicePathParameters,
	options: {
		query: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getService>>, TError, TData>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof getService>>,
					TError,
					Awaited<ReturnType<typeof getService>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getService>>, TError>;
};
/**
 * This endpoint gets a service definition for the specified cloud provider, without any account context.
 * @summary Get service
 */
export function useGetService<
	TData = Awaited<ReturnType<typeof getService>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetServicePathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getService>>, TError, TData>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof getService>>,
					TError,
					Awaited<ReturnType<typeof getService>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getService>>, TError>;
};
/**
 * This endpoint gets a service definition for the specified cloud provider, without any account context.
 * @summary Get service
 */
export function useGetService<
	TData = Awaited<ReturnType<typeof getService>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetServicePathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getService>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getService>>, TError>;
};
/**
 * This endpoint gets a service definition for the specified cloud provider, without any account context.
 * @summary Get service
 */
export function useGetService<
	TData = Awaited<ReturnType<typeof getService>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ cloudProvider, serviceId }: GetServicePathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getService>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getService>>, TError>;
} {
	const queryOptions = getGetServiceQueryOptions(
		{ cloudProvider, serviceId },
		options,
	);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof getService>>, TError>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useGetService} query
 */
export const invalidateGetService = async (
	queryClient: QueryClient,
	{ cloudProvider, serviceId }: GetServicePathParameters,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getGetServiceQueryKey({ cloudProvider, serviceId }) },
		options,
	);

	return queryClient;
};
