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
	CreateSubscription201,
	GetSubscription200,
	RenderErrorResponseDTO,
	SubscriptiontypesPostableSubscriptionDTO,
	UpdateSubscription200,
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
 * This endpoint gets the organization's subscription along with its usage and billing details.
 * @summary Get the subscription.
 */
export const getSubscription = (signal?: AbortSignal) => {
	return GeneratedAPIInstance<GetSubscription200>({
		url: `/api/v1/subscriptions`,
		method: 'GET',
		signal,
	});
};

export const getGetSubscriptionQueryKey = () => {
	const queryKey = [`/api/v1/subscriptions`] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof getSubscription>>,
		ErrorType<RenderErrorResponseDTO>
	>;
};

export const getGetSubscriptionQueryOptions = <
	TData = Awaited<ReturnType<typeof getSubscription>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(options?: {
	query?: Partial<
		UseQueryOptions<Awaited<ReturnType<typeof getSubscription>>, TError, TData>
	>;
}) => {
	const { query: queryOptions } = options ?? {};

	const queryKey = queryOptions?.queryKey ?? getGetSubscriptionQueryKey();

	const queryFn: QueryFunction<Awaited<ReturnType<typeof getSubscription>>> = ({
		signal,
	}) => getSubscription(signal);

	return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
		Awaited<ReturnType<typeof getSubscription>>,
		TError,
		TData
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getSubscription>>,
			TError
		>;
	};
};

export type GetSubscriptionQueryResult = NonNullable<
	Awaited<ReturnType<typeof getSubscription>>
>;
export type GetSubscriptionQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * This endpoint gets the organization's subscription along with its usage and billing details.
 * @summary Get the subscription.
 */
export function useGetSubscription<
	TData = Awaited<ReturnType<typeof getSubscription>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	options: {
		query: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getSubscription>>, TError, TData>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof getSubscription>>,
					TError,
					Awaited<ReturnType<typeof getSubscription>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getSubscription>>,
		TError
	>;
};
/**
 * This endpoint gets the organization's subscription along with its usage and billing details.
 * @summary Get the subscription.
 */
export function useGetSubscription<
	TData = Awaited<ReturnType<typeof getSubscription>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getSubscription>>, TError, TData>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof getSubscription>>,
					TError,
					Awaited<ReturnType<typeof getSubscription>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getSubscription>>,
		TError
	>;
};
/**
 * This endpoint gets the organization's subscription along with its usage and billing details.
 * @summary Get the subscription.
 */
export function useGetSubscription<
	TData = Awaited<ReturnType<typeof getSubscription>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getSubscription>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getSubscription>>,
		TError
	>;
};
/**
 * This endpoint gets the organization's subscription along with its usage and billing details.
 * @summary Get the subscription.
 */
export function useGetSubscription<
	TData = Awaited<ReturnType<typeof getSubscription>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getSubscription>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getSubscription>>,
		TError
	>;
} {
	const queryOptions = getGetSubscriptionQueryOptions(options);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getSubscription>>,
			TError
		>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useGetSubscription} query
 */
export const invalidateGetSubscription = async (
	queryClient: QueryClient,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getGetSubscriptionQueryKey() },
		options,
	);

	return queryClient;
};

/**
 * This endpoint creates a subscription for the organization.
 * @summary Create a subscription.
 */
export const createSubscription = (
	subscriptiontypesPostableSubscriptionDTO?: BodyType<SubscriptiontypesPostableSubscriptionDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<CreateSubscription201>({
		url: `/api/v1/subscriptions`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: subscriptiontypesPostableSubscriptionDTO,
		signal,
	});
};

export const getCreateSubscriptionMutationKey = () =>
	['createSubscription'] as const;

export const getCreateSubscriptionMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createSubscription>>,
		TError,
		CreateSubscriptionMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof createSubscription>>,
	TError,
	CreateSubscriptionMutationVariables,
	TContext
> => {
	const mutationKey = getCreateSubscriptionMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof createSubscription>>,
		CreateSubscriptionMutationVariables
	> = (props) => {
		const { data } = props ?? {};

		return createSubscription(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type CreateSubscriptionMutationResult = NonNullable<
	Awaited<ReturnType<typeof createSubscription>>
>;
export type CreateSubscriptionMutationBody =
	| BodyType<SubscriptiontypesPostableSubscriptionDTO>
	| undefined;
export type CreateSubscriptionMutationError = ErrorType<RenderErrorResponseDTO>;
export type CreateSubscriptionMutationVariables = {
	data?: BodyType<SubscriptiontypesPostableSubscriptionDTO>;
};

/**
 * This endpoint creates a subscription for the organization.
 * @summary Create a subscription.
 */
export const useCreateSubscription = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof createSubscription>>,
			TError,
			CreateSubscriptionMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof createSubscription>>,
	TError,
	CreateSubscriptionMutationVariables,
	TContext
> => {
	return useMutation(getCreateSubscriptionMutationOptions(options), queryClient);
};
/**
 * This endpoint updates the organization's subscription.
 * @summary Update the subscription.
 */
export const updateSubscription = (
	subscriptiontypesPostableSubscriptionDTO?: BodyType<SubscriptiontypesPostableSubscriptionDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<UpdateSubscription200>({
		url: `/api/v1/subscriptions`,
		method: 'PUT',
		headers: { 'Content-Type': 'application/json' },
		data: subscriptiontypesPostableSubscriptionDTO,
		signal,
	});
};

export const getUpdateSubscriptionMutationKey = () =>
	['updateSubscription'] as const;

export const getUpdateSubscriptionMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof updateSubscription>>,
		TError,
		UpdateSubscriptionMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof updateSubscription>>,
	TError,
	UpdateSubscriptionMutationVariables,
	TContext
> => {
	const mutationKey = getUpdateSubscriptionMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof updateSubscription>>,
		UpdateSubscriptionMutationVariables
	> = (props) => {
		const { data } = props ?? {};

		return updateSubscription(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type UpdateSubscriptionMutationResult = NonNullable<
	Awaited<ReturnType<typeof updateSubscription>>
>;
export type UpdateSubscriptionMutationBody =
	| BodyType<SubscriptiontypesPostableSubscriptionDTO>
	| undefined;
export type UpdateSubscriptionMutationError = ErrorType<RenderErrorResponseDTO>;
export type UpdateSubscriptionMutationVariables = {
	data?: BodyType<SubscriptiontypesPostableSubscriptionDTO>;
};

/**
 * This endpoint updates the organization's subscription.
 * @summary Update the subscription.
 */
export const useUpdateSubscription = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof updateSubscription>>,
			TError,
			UpdateSubscriptionMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof updateSubscription>>,
	TError,
	UpdateSubscriptionMutationVariables,
	TContext
> => {
	return useMutation(getUpdateSubscriptionMutationOptions(options), queryClient);
};
