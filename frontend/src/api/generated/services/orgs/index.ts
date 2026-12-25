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
	GetMyOrganization200,
	RenderErrorResponseDTO,
	TypesOrganizationDTO,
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
 * This endpoint returns the organization I belong to
 * @summary Get my organization
 */
export const getMyOrganization = (signal?: AbortSignal) => {
	return GeneratedAPIInstance<GetMyOrganization200>({
		url: `/api/v2/orgs/me`,
		method: 'GET',
		signal,
	});
};

export const getGetMyOrganizationQueryKey = () => {
	const queryKey = [`/api/v2/orgs/me`] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof getMyOrganization>>,
		ErrorType<RenderErrorResponseDTO>
	>;
};

export const getGetMyOrganizationQueryOptions = <
	TData = Awaited<ReturnType<typeof getMyOrganization>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(options?: {
	query?: Partial<
		UseQueryOptions<Awaited<ReturnType<typeof getMyOrganization>>, TError, TData>
	>;
}) => {
	const { query: queryOptions } = options ?? {};

	const queryKey = queryOptions?.queryKey ?? getGetMyOrganizationQueryKey();

	const queryFn: QueryFunction<
		Awaited<ReturnType<typeof getMyOrganization>>
	> = ({ signal }) => getMyOrganization(signal);

	return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
		Awaited<ReturnType<typeof getMyOrganization>>,
		TError,
		TData
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getMyOrganization>>,
			TError
		>;
	};
};

export type GetMyOrganizationQueryResult = NonNullable<
	Awaited<ReturnType<typeof getMyOrganization>>
>;
export type GetMyOrganizationQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * This endpoint returns the organization I belong to
 * @summary Get my organization
 */
export function useGetMyOrganization<
	TData = Awaited<ReturnType<typeof getMyOrganization>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	options: {
		query: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getMyOrganization>>, TError, TData>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof getMyOrganization>>,
					TError,
					Awaited<ReturnType<typeof getMyOrganization>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getMyOrganization>>,
		TError
	>;
};
/**
 * This endpoint returns the organization I belong to
 * @summary Get my organization
 */
export function useGetMyOrganization<
	TData = Awaited<ReturnType<typeof getMyOrganization>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getMyOrganization>>, TError, TData>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof getMyOrganization>>,
					TError,
					Awaited<ReturnType<typeof getMyOrganization>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getMyOrganization>>,
		TError
	>;
};
/**
 * This endpoint returns the organization I belong to
 * @summary Get my organization
 */
export function useGetMyOrganization<
	TData = Awaited<ReturnType<typeof getMyOrganization>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getMyOrganization>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getMyOrganization>>,
		TError
	>;
};
/**
 * This endpoint returns the organization I belong to
 * @summary Get my organization
 */
export function useGetMyOrganization<
	TData = Awaited<ReturnType<typeof getMyOrganization>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getMyOrganization>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getMyOrganization>>,
		TError
	>;
} {
	const queryOptions = getGetMyOrganizationQueryOptions(options);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getMyOrganization>>,
			TError
		>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useGetMyOrganization} query
 */
export const invalidateGetMyOrganization = async (
	queryClient: QueryClient,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getGetMyOrganizationQueryKey() },
		options,
	);

	return queryClient;
};

/**
 * This endpoint updates the organization I belong to
 * @summary Update my organization
 */
export const updateMyOrganization = (
	typesOrganizationDTO?: BodyType<TypesOrganizationDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<void>({
		url: `/api/v2/orgs/me`,
		method: 'PUT',
		headers: { 'Content-Type': 'application/json' },
		data: typesOrganizationDTO,
		signal,
	});
};

export const getUpdateMyOrganizationMutationKey = () =>
	['updateMyOrganization'] as const;

export const getUpdateMyOrganizationMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof updateMyOrganization>>,
		TError,
		UpdateMyOrganizationMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof updateMyOrganization>>,
	TError,
	UpdateMyOrganizationMutationVariables,
	TContext
> => {
	const mutationKey = getUpdateMyOrganizationMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof updateMyOrganization>>,
		UpdateMyOrganizationMutationVariables
	> = (props) => {
		const { data } = props ?? {};

		return updateMyOrganization(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type UpdateMyOrganizationMutationResult = NonNullable<
	Awaited<ReturnType<typeof updateMyOrganization>>
>;
export type UpdateMyOrganizationMutationBody =
	| BodyType<TypesOrganizationDTO>
	| undefined;
export type UpdateMyOrganizationMutationError =
	ErrorType<RenderErrorResponseDTO>;
export type UpdateMyOrganizationMutationVariables = {
	data?: BodyType<TypesOrganizationDTO>;
};

/**
 * This endpoint updates the organization I belong to
 * @summary Update my organization
 */
export const useUpdateMyOrganization = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof updateMyOrganization>>,
			TError,
			UpdateMyOrganizationMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof updateMyOrganization>>,
	TError,
	UpdateMyOrganizationMutationVariables,
	TContext
> => {
	return useMutation(
		getUpdateMyOrganizationMutationOptions(options),
		queryClient,
	);
};
