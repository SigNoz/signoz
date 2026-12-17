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
	CreateNotificationTemplate201,
	DeleteNotificationTemplatePathParameters,
	GetNotificationTemplate200,
	GetNotificationTemplatePathParameters,
	ListNotificationTemplates200,
	ListNotificationTemplatesParams,
	NotificationtemplatetypesPostableNotificationTemplateDTO,
	NotificationtemplatetypesUpdatableNotificationTemplateDTO,
	RenderErrorResponseDTO,
	UpdateNotificationTemplate200,
	UpdateNotificationTemplatePathParameters,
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
 * Returns the org's managed and custom notification templates, optionally filtered by alert type.
 * @summary List notification templates
 */
export const listNotificationTemplates = (
	params?: ListNotificationTemplatesParams,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<ListNotificationTemplates200>({
		url: `/api/v1/notification_templates`,
		method: 'GET',
		params,
		signal,
	});
};

export const getListNotificationTemplatesQueryKey = (
	params?: ListNotificationTemplatesParams,
) => {
	return [
		`/api/v1/notification_templates`,
		...(params ? [params] : []),
	] as const;
};

export const getListNotificationTemplatesQueryOptions = <
	TData = Awaited<ReturnType<typeof listNotificationTemplates>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListNotificationTemplatesParams,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof listNotificationTemplates>>,
			TError,
			TData
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey =
		queryOptions?.queryKey ?? getListNotificationTemplatesQueryKey(params);

	const queryFn: QueryFunction<
		Awaited<ReturnType<typeof listNotificationTemplates>>
	> = ({ signal }) => listNotificationTemplates(params, signal);

	return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
		Awaited<ReturnType<typeof listNotificationTemplates>>,
		TError,
		TData
	> & { queryKey: QueryKey };
};

export type ListNotificationTemplatesQueryResult = NonNullable<
	Awaited<ReturnType<typeof listNotificationTemplates>>
>;
export type ListNotificationTemplatesQueryError =
	ErrorType<RenderErrorResponseDTO>;

/**
 * @summary List notification templates
 */

export function useListNotificationTemplates<
	TData = Awaited<ReturnType<typeof listNotificationTemplates>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListNotificationTemplatesParams,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof listNotificationTemplates>>,
			TError,
			TData
		>;
	},
): UseQueryResult<TData, TError> & { queryKey: QueryKey } {
	const queryOptions = getListNotificationTemplatesQueryOptions(params, options);

	const query = useQuery(queryOptions) as UseQueryResult<TData, TError> & {
		queryKey: QueryKey;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary List notification templates
 */
export const invalidateListNotificationTemplates = async (
	queryClient: QueryClient,
	params?: ListNotificationTemplatesParams,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getListNotificationTemplatesQueryKey(params) },
		options,
	);

	return queryClient;
};

/**
 * Creates a custom notification template. With isDefault, it replaces the current default of its alert type.
 * @summary Create a notification template
 */
export const createNotificationTemplate = (
	notificationtemplatetypesPostableNotificationTemplateDTO?: BodyType<NotificationtemplatetypesPostableNotificationTemplateDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<CreateNotificationTemplate201>({
		url: `/api/v1/notification_templates`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: notificationtemplatetypesPostableNotificationTemplateDTO,
		signal,
	});
};

export const getCreateNotificationTemplateMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createNotificationTemplate>>,
		TError,
		{ data?: BodyType<NotificationtemplatetypesPostableNotificationTemplateDTO> },
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof createNotificationTemplate>>,
	TError,
	{ data?: BodyType<NotificationtemplatetypesPostableNotificationTemplateDTO> },
	TContext
> => {
	const mutationKey = ['createNotificationTemplate'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof createNotificationTemplate>>,
		{ data?: BodyType<NotificationtemplatetypesPostableNotificationTemplateDTO> }
	> = (props) => {
		const { data } = props ?? {};

		return createNotificationTemplate(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type CreateNotificationTemplateMutationResult = NonNullable<
	Awaited<ReturnType<typeof createNotificationTemplate>>
>;
export type CreateNotificationTemplateMutationBody =
	| BodyType<NotificationtemplatetypesPostableNotificationTemplateDTO>
	| undefined;
export type CreateNotificationTemplateMutationError =
	ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Create a notification template
 */
export const useCreateNotificationTemplate = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createNotificationTemplate>>,
		TError,
		{ data?: BodyType<NotificationtemplatetypesPostableNotificationTemplateDTO> },
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof createNotificationTemplate>>,
	TError,
	{ data?: BodyType<NotificationtemplatetypesPostableNotificationTemplateDTO> },
	TContext
> => {
	return useMutation(getCreateNotificationTemplateMutationOptions(options));
};
/**
 * Deletes a custom notification template. When it was the default, the managed template of its alert type becomes the default. Managed templates can't be deleted.
 * @summary Delete a notification template
 */
export const deleteNotificationTemplate = (
	{ id }: DeleteNotificationTemplatePathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<void>({
		url: `/api/v1/notification_templates/${id}`,
		method: 'DELETE',
		signal,
	});
};

export const getDeleteNotificationTemplateMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof deleteNotificationTemplate>>,
		TError,
		{ pathParams: DeleteNotificationTemplatePathParameters },
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof deleteNotificationTemplate>>,
	TError,
	{ pathParams: DeleteNotificationTemplatePathParameters },
	TContext
> => {
	const mutationKey = ['deleteNotificationTemplate'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof deleteNotificationTemplate>>,
		{ pathParams: DeleteNotificationTemplatePathParameters }
	> = (props) => {
		const { pathParams } = props ?? {};

		return deleteNotificationTemplate(pathParams);
	};

	return { mutationFn, ...mutationOptions };
};

export type DeleteNotificationTemplateMutationResult = NonNullable<
	Awaited<ReturnType<typeof deleteNotificationTemplate>>
>;

export type DeleteNotificationTemplateMutationError =
	ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Delete a notification template
 */
export const useDeleteNotificationTemplate = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof deleteNotificationTemplate>>,
		TError,
		{ pathParams: DeleteNotificationTemplatePathParameters },
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof deleteNotificationTemplate>>,
	TError,
	{ pathParams: DeleteNotificationTemplatePathParameters },
	TContext
> => {
	return useMutation(getDeleteNotificationTemplateMutationOptions(options));
};
/**
 * Returns a notification template by ID.
 * @summary Get a notification template
 */
export const getNotificationTemplate = (
	{ id }: GetNotificationTemplatePathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<GetNotificationTemplate200>({
		url: `/api/v1/notification_templates/${id}`,
		method: 'GET',
		signal,
	});
};

export const getGetNotificationTemplateQueryKey = ({
	id,
}: GetNotificationTemplatePathParameters) => {
	return [`/api/v1/notification_templates/${id}`] as const;
};

export const getGetNotificationTemplateQueryOptions = <
	TData = Awaited<ReturnType<typeof getNotificationTemplate>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ id }: GetNotificationTemplatePathParameters,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof getNotificationTemplate>>,
			TError,
			TData
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey =
		queryOptions?.queryKey ?? getGetNotificationTemplateQueryKey({ id });

	const queryFn: QueryFunction<
		Awaited<ReturnType<typeof getNotificationTemplate>>
	> = ({ signal }) => getNotificationTemplate({ id }, signal);

	return {
		queryKey,
		queryFn,
		enabled: id !== null && id !== undefined,
		...queryOptions,
	} as UseQueryOptions<
		Awaited<ReturnType<typeof getNotificationTemplate>>,
		TError,
		TData
	> & { queryKey: QueryKey };
};

export type GetNotificationTemplateQueryResult = NonNullable<
	Awaited<ReturnType<typeof getNotificationTemplate>>
>;
export type GetNotificationTemplateQueryError =
	ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Get a notification template
 */

export function useGetNotificationTemplate<
	TData = Awaited<ReturnType<typeof getNotificationTemplate>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ id }: GetNotificationTemplatePathParameters,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof getNotificationTemplate>>,
			TError,
			TData
		>;
	},
): UseQueryResult<TData, TError> & { queryKey: QueryKey } {
	const queryOptions = getGetNotificationTemplateQueryOptions({ id }, options);

	const query = useQuery(queryOptions) as UseQueryResult<TData, TError> & {
		queryKey: QueryKey;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Get a notification template
 */
export const invalidateGetNotificationTemplate = async (
	queryClient: QueryClient,
	{ id }: GetNotificationTemplatePathParameters,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getGetNotificationTemplateQueryKey({ id }) },
		options,
	);

	return queryClient;
};

/**
 * Replaces a notification template. Managed templates take only isDefault and ignore the other fields. Setting isDefault replaces the current default of the alert type; unsetting it on the current default is rejected.
 * @summary Update a notification template
 */
export const updateNotificationTemplate = (
	{ id }: UpdateNotificationTemplatePathParameters,
	notificationtemplatetypesUpdatableNotificationTemplateDTO?: BodyType<NotificationtemplatetypesUpdatableNotificationTemplateDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<UpdateNotificationTemplate200>({
		url: `/api/v1/notification_templates/${id}`,
		method: 'PUT',
		headers: { 'Content-Type': 'application/json' },
		data: notificationtemplatetypesUpdatableNotificationTemplateDTO,
		signal,
	});
};

export const getUpdateNotificationTemplateMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof updateNotificationTemplate>>,
		TError,
		{
			pathParams: UpdateNotificationTemplatePathParameters;
			data?: BodyType<NotificationtemplatetypesUpdatableNotificationTemplateDTO>;
		},
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof updateNotificationTemplate>>,
	TError,
	{
		pathParams: UpdateNotificationTemplatePathParameters;
		data?: BodyType<NotificationtemplatetypesUpdatableNotificationTemplateDTO>;
	},
	TContext
> => {
	const mutationKey = ['updateNotificationTemplate'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof updateNotificationTemplate>>,
		{
			pathParams: UpdateNotificationTemplatePathParameters;
			data?: BodyType<NotificationtemplatetypesUpdatableNotificationTemplateDTO>;
		}
	> = (props) => {
		const { pathParams, data } = props ?? {};

		return updateNotificationTemplate(pathParams, data);
	};

	return { mutationFn, ...mutationOptions };
};

export type UpdateNotificationTemplateMutationResult = NonNullable<
	Awaited<ReturnType<typeof updateNotificationTemplate>>
>;
export type UpdateNotificationTemplateMutationBody =
	| BodyType<NotificationtemplatetypesUpdatableNotificationTemplateDTO>
	| undefined;
export type UpdateNotificationTemplateMutationError =
	ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Update a notification template
 */
export const useUpdateNotificationTemplate = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof updateNotificationTemplate>>,
		TError,
		{
			pathParams: UpdateNotificationTemplatePathParameters;
			data?: BodyType<NotificationtemplatetypesUpdatableNotificationTemplateDTO>;
		},
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof updateNotificationTemplate>>,
	TError,
	{
		pathParams: UpdateNotificationTemplatePathParameters;
		data?: BodyType<NotificationtemplatetypesUpdatableNotificationTemplateDTO>;
	},
	TContext
> => {
	return useMutation(getUpdateNotificationTemplateMutationOptions(options));
};
