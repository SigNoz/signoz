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
	AlertmanagertypesPostableNotificationChannelDTO,
	AlertmanagertypesRepairChannelParamsDTO,
	AlertmanagertypesTestableNotificationChannelDTO,
	AlertmanagertypesUpdatableNotificationChannelDTO,
	CreateNotificationChannel201,
	DeleteNotificationChannelPathParameters,
	GetNotificationChannel200,
	GetNotificationChannelPathParameters,
	ListNotificationChannels200,
	ListNotificationChannelsParams,
	RenderErrorResponseDTO,
	RepairNotificationChannel200,
	RepairNotificationChannelParams,
	RepairNotificationChannelPathParameters,
	UpdateNotificationChannel200,
	UpdateNotificationChannelPathParameters,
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
 * Returns a page of notification channels for the org. Each entry carries the channel's identity and kind but not its configuration; fetch a channel by ID for that. Supports a case-insensitive display name search (`query`), a kind filter (`kind`), sort (`updated_at`/`created_at`/`name`), order (`asc`/`desc`), and offset-based pagination (`limit`/`offset`).
 * @summary List notification channels
 */
export const listNotificationChannels = (
	params?: ListNotificationChannelsParams,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<ListNotificationChannels200>({
		url: `/api/v2/notification_channels`,
		method: 'GET',
		params,
		signal,
	});
};

export const getListNotificationChannelsQueryKey = (
	params?: ListNotificationChannelsParams,
) => {
	return [`/api/v2/notification_channels`, ...(params ? [params] : [])] as const;
};

export const getListNotificationChannelsQueryOptions = <
	TData = Awaited<ReturnType<typeof listNotificationChannels>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListNotificationChannelsParams,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof listNotificationChannels>>,
			TError,
			TData
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey =
		queryOptions?.queryKey ?? getListNotificationChannelsQueryKey(params);

	const queryFn: QueryFunction<
		Awaited<ReturnType<typeof listNotificationChannels>>
	> = ({ signal }) => listNotificationChannels(params, signal);

	return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
		Awaited<ReturnType<typeof listNotificationChannels>>,
		TError,
		TData
	> & { queryKey: QueryKey };
};

export type ListNotificationChannelsQueryResult = NonNullable<
	Awaited<ReturnType<typeof listNotificationChannels>>
>;
export type ListNotificationChannelsQueryError =
	ErrorType<RenderErrorResponseDTO>;

/**
 * @summary List notification channels
 */

export function useListNotificationChannels<
	TData = Awaited<ReturnType<typeof listNotificationChannels>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListNotificationChannelsParams,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof listNotificationChannels>>,
			TError,
			TData
		>;
	},
): UseQueryResult<TData, TError> & { queryKey: QueryKey } {
	const queryOptions = getListNotificationChannelsQueryOptions(params, options);

	const query = useQuery(queryOptions) as UseQueryResult<TData, TError> & {
		queryKey: QueryKey;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary List notification channels
 */
export const invalidateListNotificationChannels = async (
	queryClient: QueryClient,
	params?: ListNotificationChannelsParams,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getListNotificationChannelsQueryKey(params) },
		options,
	);

	return queryClient;
};

/**
 * This endpoint creates a notification channel
 * @summary Create notification channel
 */
export const createNotificationChannel = (
	alertmanagertypesPostableNotificationChannelDTO?: BodyType<AlertmanagertypesPostableNotificationChannelDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<CreateNotificationChannel201>({
		url: `/api/v2/notification_channels`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: alertmanagertypesPostableNotificationChannelDTO,
		signal,
	});
};

export const getCreateNotificationChannelMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createNotificationChannel>>,
		TError,
		{ data?: BodyType<AlertmanagertypesPostableNotificationChannelDTO> },
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof createNotificationChannel>>,
	TError,
	{ data?: BodyType<AlertmanagertypesPostableNotificationChannelDTO> },
	TContext
> => {
	const mutationKey = ['createNotificationChannel'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof createNotificationChannel>>,
		{ data?: BodyType<AlertmanagertypesPostableNotificationChannelDTO> }
	> = (props) => {
		const { data } = props ?? {};

		return createNotificationChannel(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type CreateNotificationChannelMutationResult = NonNullable<
	Awaited<ReturnType<typeof createNotificationChannel>>
>;
export type CreateNotificationChannelMutationBody =
	| BodyType<AlertmanagertypesPostableNotificationChannelDTO>
	| undefined;
export type CreateNotificationChannelMutationError =
	ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Create notification channel
 */
export const useCreateNotificationChannel = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createNotificationChannel>>,
		TError,
		{ data?: BodyType<AlertmanagertypesPostableNotificationChannelDTO> },
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof createNotificationChannel>>,
	TError,
	{ data?: BodyType<AlertmanagertypesPostableNotificationChannelDTO> },
	TContext
> => {
	return useMutation(getCreateNotificationChannelMutationOptions(options));
};
/**
 * This endpoint deletes a notification channel by ID
 * @summary Delete notification channel
 */
export const deleteNotificationChannel = (
	{ id }: DeleteNotificationChannelPathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<void>({
		url: `/api/v2/notification_channels/${id}`,
		method: 'DELETE',
		signal,
	});
};

export const getDeleteNotificationChannelMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof deleteNotificationChannel>>,
		TError,
		{ pathParams: DeleteNotificationChannelPathParameters },
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof deleteNotificationChannel>>,
	TError,
	{ pathParams: DeleteNotificationChannelPathParameters },
	TContext
> => {
	const mutationKey = ['deleteNotificationChannel'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof deleteNotificationChannel>>,
		{ pathParams: DeleteNotificationChannelPathParameters }
	> = (props) => {
		const { pathParams } = props ?? {};

		return deleteNotificationChannel(pathParams);
	};

	return { mutationFn, ...mutationOptions };
};

export type DeleteNotificationChannelMutationResult = NonNullable<
	Awaited<ReturnType<typeof deleteNotificationChannel>>
>;

export type DeleteNotificationChannelMutationError =
	ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Delete notification channel
 */
export const useDeleteNotificationChannel = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof deleteNotificationChannel>>,
		TError,
		{ pathParams: DeleteNotificationChannelPathParameters },
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof deleteNotificationChannel>>,
	TError,
	{ pathParams: DeleteNotificationChannelPathParameters },
	TContext
> => {
	return useMutation(getDeleteNotificationChannelMutationOptions(options));
};
/**
 * This endpoint returns a notification channel by ID. A channel written by the v1 API can carry a configuration this API does not model.
 * @summary Get notification channel by ID
 */
export const getNotificationChannel = (
	{ id }: GetNotificationChannelPathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<GetNotificationChannel200>({
		url: `/api/v2/notification_channels/${id}`,
		method: 'GET',
		signal,
	});
};

export const getGetNotificationChannelQueryKey = ({
	id,
}: GetNotificationChannelPathParameters) => {
	return [`/api/v2/notification_channels/${id}`] as const;
};

export const getGetNotificationChannelQueryOptions = <
	TData = Awaited<ReturnType<typeof getNotificationChannel>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ id }: GetNotificationChannelPathParameters,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof getNotificationChannel>>,
			TError,
			TData
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey =
		queryOptions?.queryKey ?? getGetNotificationChannelQueryKey({ id });

	const queryFn: QueryFunction<
		Awaited<ReturnType<typeof getNotificationChannel>>
	> = ({ signal }) => getNotificationChannel({ id }, signal);

	return {
		queryKey,
		queryFn,
		enabled: id !== null && id !== undefined,
		...queryOptions,
	} as UseQueryOptions<
		Awaited<ReturnType<typeof getNotificationChannel>>,
		TError,
		TData
	> & { queryKey: QueryKey };
};

export type GetNotificationChannelQueryResult = NonNullable<
	Awaited<ReturnType<typeof getNotificationChannel>>
>;
export type GetNotificationChannelQueryError =
	ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Get notification channel by ID
 */

export function useGetNotificationChannel<
	TData = Awaited<ReturnType<typeof getNotificationChannel>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ id }: GetNotificationChannelPathParameters,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof getNotificationChannel>>,
			TError,
			TData
		>;
	},
): UseQueryResult<TData, TError> & { queryKey: QueryKey } {
	const queryOptions = getGetNotificationChannelQueryOptions({ id }, options);

	const query = useQuery(queryOptions) as UseQueryResult<TData, TError> & {
		queryKey: QueryKey;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Get notification channel by ID
 */
export const invalidateGetNotificationChannel = async (
	queryClient: QueryClient,
	{ id }: GetNotificationChannelPathParameters,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getGetNotificationChannelQueryKey({ id }) },
		options,
	);

	return queryClient;
};

/**
 * This endpoint replaces a notification channel's configuration in full. Neither name is part of the request body: both are immutable. The kind may change, which replaces the channel's notifier configuration.
 * @summary Update notification channel
 */
export const updateNotificationChannel = (
	{ id }: UpdateNotificationChannelPathParameters,
	alertmanagertypesUpdatableNotificationChannelDTO?: BodyType<AlertmanagertypesUpdatableNotificationChannelDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<UpdateNotificationChannel200>({
		url: `/api/v2/notification_channels/${id}`,
		method: 'PUT',
		headers: { 'Content-Type': 'application/json' },
		data: alertmanagertypesUpdatableNotificationChannelDTO,
		signal,
	});
};

export const getUpdateNotificationChannelMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof updateNotificationChannel>>,
		TError,
		{
			pathParams: UpdateNotificationChannelPathParameters;
			data?: BodyType<AlertmanagertypesUpdatableNotificationChannelDTO>;
		},
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof updateNotificationChannel>>,
	TError,
	{
		pathParams: UpdateNotificationChannelPathParameters;
		data?: BodyType<AlertmanagertypesUpdatableNotificationChannelDTO>;
	},
	TContext
> => {
	const mutationKey = ['updateNotificationChannel'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof updateNotificationChannel>>,
		{
			pathParams: UpdateNotificationChannelPathParameters;
			data?: BodyType<AlertmanagertypesUpdatableNotificationChannelDTO>;
		}
	> = (props) => {
		const { pathParams, data } = props ?? {};

		return updateNotificationChannel(pathParams, data);
	};

	return { mutationFn, ...mutationOptions };
};

export type UpdateNotificationChannelMutationResult = NonNullable<
	Awaited<ReturnType<typeof updateNotificationChannel>>
>;
export type UpdateNotificationChannelMutationBody =
	| BodyType<AlertmanagertypesUpdatableNotificationChannelDTO>
	| undefined;
export type UpdateNotificationChannelMutationError =
	ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Update notification channel
 */
export const useUpdateNotificationChannel = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof updateNotificationChannel>>,
		TError,
		{
			pathParams: UpdateNotificationChannelPathParameters;
			data?: BodyType<AlertmanagertypesUpdatableNotificationChannelDTO>;
		},
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof updateNotificationChannel>>,
	TError,
	{
		pathParams: UpdateNotificationChannelPathParameters;
		data?: BodyType<AlertmanagertypesUpdatableNotificationChannelDTO>;
	},
	TContext
> => {
	return useMutation(getUpdateNotificationChannelMutationOptions(options));
};
/**
 * This endpoint diagnoses a stored channel that the v2 API cannot read and applies the fitting action: a channel carrying several notifier configurations is split into one channel per configuration, keeping this ID for the first; a channel whose notifier kind v2 does not model is deleted; a channel with an empty stored type has it rewritten from its data. A delete is refused while a routing policy still names the channel. Nothing is written unless apply=true; by default the response only shows what would happen.
 * @summary Repair notification channel
 */
export const repairNotificationChannel = (
	{ id }: RepairNotificationChannelPathParameters,
	alertmanagertypesRepairChannelParamsDTO?: BodyType<AlertmanagertypesRepairChannelParamsDTO>,
	params?: RepairNotificationChannelParams,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<RepairNotificationChannel200>({
		url: `/api/v2/notification_channels/${id}/repair`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: alertmanagertypesRepairChannelParamsDTO,
		params,
		signal,
	});
};

export const getRepairNotificationChannelMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof repairNotificationChannel>>,
		TError,
		{
			pathParams: RepairNotificationChannelPathParameters;
			data?: BodyType<AlertmanagertypesRepairChannelParamsDTO>;
			params?: RepairNotificationChannelParams;
		},
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof repairNotificationChannel>>,
	TError,
	{
		pathParams: RepairNotificationChannelPathParameters;
		data?: BodyType<AlertmanagertypesRepairChannelParamsDTO>;
		params?: RepairNotificationChannelParams;
	},
	TContext
> => {
	const mutationKey = ['repairNotificationChannel'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof repairNotificationChannel>>,
		{
			pathParams: RepairNotificationChannelPathParameters;
			data?: BodyType<AlertmanagertypesRepairChannelParamsDTO>;
			params?: RepairNotificationChannelParams;
		}
	> = (props) => {
		const { pathParams, data, params } = props ?? {};

		return repairNotificationChannel(pathParams, data, params);
	};

	return { mutationFn, ...mutationOptions };
};

export type RepairNotificationChannelMutationResult = NonNullable<
	Awaited<ReturnType<typeof repairNotificationChannel>>
>;
export type RepairNotificationChannelMutationBody =
	| BodyType<AlertmanagertypesRepairChannelParamsDTO>
	| undefined;
export type RepairNotificationChannelMutationError =
	ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Repair notification channel
 */
export const useRepairNotificationChannel = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof repairNotificationChannel>>,
		TError,
		{
			pathParams: RepairNotificationChannelPathParameters;
			data?: BodyType<AlertmanagertypesRepairChannelParamsDTO>;
			params?: RepairNotificationChannelParams;
		},
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof repairNotificationChannel>>,
	TError,
	{
		pathParams: RepairNotificationChannelPathParameters;
		data?: BodyType<AlertmanagertypesRepairChannelParamsDTO>;
		params?: RepairNotificationChannelParams;
	},
	TContext
> => {
	return useMutation(getRepairNotificationChannelMutationOptions(options));
};
/**
 * This endpoint sends a test notification for the configuration in the request body. The channel need not exist and nothing is persisted, so the body carries a configuration only.
 * @summary Test notification channel
 */
export const testNotificationChannel = (
	alertmanagertypesTestableNotificationChannelDTO?: BodyType<AlertmanagertypesTestableNotificationChannelDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<void>({
		url: `/api/v2/notification_channels/test`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: alertmanagertypesTestableNotificationChannelDTO,
		signal,
	});
};

export const getTestNotificationChannelMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof testNotificationChannel>>,
		TError,
		{ data?: BodyType<AlertmanagertypesTestableNotificationChannelDTO> },
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof testNotificationChannel>>,
	TError,
	{ data?: BodyType<AlertmanagertypesTestableNotificationChannelDTO> },
	TContext
> => {
	const mutationKey = ['testNotificationChannel'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof testNotificationChannel>>,
		{ data?: BodyType<AlertmanagertypesTestableNotificationChannelDTO> }
	> = (props) => {
		const { data } = props ?? {};

		return testNotificationChannel(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type TestNotificationChannelMutationResult = NonNullable<
	Awaited<ReturnType<typeof testNotificationChannel>>
>;
export type TestNotificationChannelMutationBody =
	| BodyType<AlertmanagertypesTestableNotificationChannelDTO>
	| undefined;
export type TestNotificationChannelMutationError =
	ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Test notification channel
 */
export const useTestNotificationChannel = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof testNotificationChannel>>,
		TError,
		{ data?: BodyType<AlertmanagertypesTestableNotificationChannelDTO> },
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof testNotificationChannel>>,
	TError,
	{ data?: BodyType<AlertmanagertypesTestableNotificationChannelDTO> },
	TContext
> => {
	return useMutation(getTestNotificationChannelMutationOptions(options));
};
