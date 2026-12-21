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
	CreateDerivedMetric201,
	DeleteDerivedMetricPathParameters,
	DerivedmetrictypesPostableDefinitionDTO,
	DerivedmetrictypesPostablePreviewDTO,
	GetDerivedMetric200,
	GetDerivedMetricPathParameters,
	ListDerivedMetrics200,
	ListDerivedMetricsParams,
	PreviewDerivedMetric200,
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
 * Returns a page of the organisation's active derived metric definitions. `sort`/`order` pick the ordering and `limit`/`offset` the page.
 * @summary List derived metrics
 */
export const listDerivedMetrics = (
	params?: ListDerivedMetricsParams,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<ListDerivedMetrics200>({
		url: `/api/v2/derived_metrics`,
		method: 'GET',
		params,
		signal,
	});
};

export const getListDerivedMetricsQueryKey = (
	params?: ListDerivedMetricsParams,
) => {
	return [`/api/v2/derived_metrics`, ...(params ? [params] : [])] as const;
};

export const getListDerivedMetricsQueryOptions = <
	TData = Awaited<ReturnType<typeof listDerivedMetrics>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListDerivedMetricsParams,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof listDerivedMetrics>>,
			TError,
			TData
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey =
		queryOptions?.queryKey ?? getListDerivedMetricsQueryKey(params);

	const queryFn: QueryFunction<
		Awaited<ReturnType<typeof listDerivedMetrics>>
	> = ({ signal }) => listDerivedMetrics(params, signal);

	return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
		Awaited<ReturnType<typeof listDerivedMetrics>>,
		TError,
		TData
	> & { queryKey: QueryKey };
};

export type ListDerivedMetricsQueryResult = NonNullable<
	Awaited<ReturnType<typeof listDerivedMetrics>>
>;
export type ListDerivedMetricsQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * @summary List derived metrics
 */

export function useListDerivedMetrics<
	TData = Awaited<ReturnType<typeof listDerivedMetrics>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListDerivedMetricsParams,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof listDerivedMetrics>>,
			TError,
			TData
		>;
	},
): UseQueryResult<TData, TError> & { queryKey: QueryKey } {
	const queryOptions = getListDerivedMetricsQueryOptions(params, options);

	const query = useQuery(queryOptions) as UseQueryResult<TData, TError> & {
		queryKey: QueryKey;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary List derived metrics
 */
export const invalidateListDerivedMetrics = async (
	queryClient: QueryClient,
	params?: ListDerivedMetricsParams,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getListDerivedMetricsQueryKey(params) },
		options,
	);

	return queryClient;
};

/**
 * Creates a definition that makes collectors measure the matching spans or log records as a metric, and returns it. The name must start with `signoz.derived.` and must not belong to an existing metric or definition. A filter the translator cannot express, or labels above `maxCombinations` over the last hour, are refused.
 * @summary Create derived metric
 */
export const createDerivedMetric = (
	derivedmetrictypesPostableDefinitionDTO?: BodyType<DerivedmetrictypesPostableDefinitionDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<CreateDerivedMetric201>({
		url: `/api/v2/derived_metrics`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: derivedmetrictypesPostableDefinitionDTO,
		signal,
	});
};

export const getCreateDerivedMetricMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createDerivedMetric>>,
		TError,
		{ data?: BodyType<DerivedmetrictypesPostableDefinitionDTO> },
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof createDerivedMetric>>,
	TError,
	{ data?: BodyType<DerivedmetrictypesPostableDefinitionDTO> },
	TContext
> => {
	const mutationKey = ['createDerivedMetric'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof createDerivedMetric>>,
		{ data?: BodyType<DerivedmetrictypesPostableDefinitionDTO> }
	> = (props) => {
		const { data } = props ?? {};

		return createDerivedMetric(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type CreateDerivedMetricMutationResult = NonNullable<
	Awaited<ReturnType<typeof createDerivedMetric>>
>;
export type CreateDerivedMetricMutationBody =
	| BodyType<DerivedmetrictypesPostableDefinitionDTO>
	| undefined;
export type CreateDerivedMetricMutationError =
	ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Create derived metric
 */
export const useCreateDerivedMetric = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createDerivedMetric>>,
		TError,
		{ data?: BodyType<DerivedmetrictypesPostableDefinitionDTO> },
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof createDerivedMetric>>,
	TError,
	{ data?: BodyType<DerivedmetrictypesPostableDefinitionDTO> },
	TContext
> => {
	return useMutation(getCreateDerivedMetricMutationOptions(options));
};
/**
 * Stops the metric. The definition stays, marked deleted, so its name cannot be reused.
 * @summary Delete derived metric
 */
export const deleteDerivedMetric = (
	{ id }: DeleteDerivedMetricPathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<void>({
		url: `/api/v2/derived_metrics/${id}`,
		method: 'DELETE',
		signal,
	});
};

export const getDeleteDerivedMetricMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof deleteDerivedMetric>>,
		TError,
		{ pathParams: DeleteDerivedMetricPathParameters },
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof deleteDerivedMetric>>,
	TError,
	{ pathParams: DeleteDerivedMetricPathParameters },
	TContext
> => {
	const mutationKey = ['deleteDerivedMetric'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof deleteDerivedMetric>>,
		{ pathParams: DeleteDerivedMetricPathParameters }
	> = (props) => {
		const { pathParams } = props ?? {};

		return deleteDerivedMetric(pathParams);
	};

	return { mutationFn, ...mutationOptions };
};

export type DeleteDerivedMetricMutationResult = NonNullable<
	Awaited<ReturnType<typeof deleteDerivedMetric>>
>;

export type DeleteDerivedMetricMutationError =
	ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Delete derived metric
 */
export const useDeleteDerivedMetric = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof deleteDerivedMetric>>,
		TError,
		{ pathParams: DeleteDerivedMetricPathParameters },
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof deleteDerivedMetric>>,
	TError,
	{ pathParams: DeleteDerivedMetricPathParameters },
	TContext
> => {
	return useMutation(getDeleteDerivedMetricMutationOptions(options));
};
/**
 * Returns a derived metric definition by ID, including a deleted one, whose `deletedAt` is set.
 * @summary Get derived metric by ID
 */
export const getDerivedMetric = (
	{ id }: GetDerivedMetricPathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<GetDerivedMetric200>({
		url: `/api/v2/derived_metrics/${id}`,
		method: 'GET',
		signal,
	});
};

export const getGetDerivedMetricQueryKey = ({
	id,
}: GetDerivedMetricPathParameters) => {
	return [`/api/v2/derived_metrics/${id}`] as const;
};

export const getGetDerivedMetricQueryOptions = <
	TData = Awaited<ReturnType<typeof getDerivedMetric>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ id }: GetDerivedMetricPathParameters,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof getDerivedMetric>>,
			TError,
			TData
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey = queryOptions?.queryKey ?? getGetDerivedMetricQueryKey({ id });

	const queryFn: QueryFunction<Awaited<ReturnType<typeof getDerivedMetric>>> = ({
		signal,
	}) => getDerivedMetric({ id }, signal);

	return {
		queryKey,
		queryFn,
		enabled: id !== null && id !== undefined,
		...queryOptions,
	} as UseQueryOptions<
		Awaited<ReturnType<typeof getDerivedMetric>>,
		TError,
		TData
	> & { queryKey: QueryKey };
};

export type GetDerivedMetricQueryResult = NonNullable<
	Awaited<ReturnType<typeof getDerivedMetric>>
>;
export type GetDerivedMetricQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Get derived metric by ID
 */

export function useGetDerivedMetric<
	TData = Awaited<ReturnType<typeof getDerivedMetric>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ id }: GetDerivedMetricPathParameters,
	options?: {
		query?: UseQueryOptions<
			Awaited<ReturnType<typeof getDerivedMetric>>,
			TError,
			TData
		>;
	},
): UseQueryResult<TData, TError> & { queryKey: QueryKey } {
	const queryOptions = getGetDerivedMetricQueryOptions({ id }, options);

	const query = useQuery(queryOptions) as UseQueryResult<TData, TError> & {
		queryKey: QueryKey;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Get derived metric by ID
 */
export const invalidateGetDerivedMetric = async (
	queryClient: QueryClient,
	{ id }: GetDerivedMetricPathParameters,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getGetDerivedMetricQueryKey({ id }) },
		options,
	);

	return queryClient;
};

/**
 * Counts the label combinations among the spans or log records the filter matched over the last hour: the number create compares with `maxCombinations`. Labels resolve as they do on create.
 * @summary Preview derived metric label combinations
 */
export const previewDerivedMetric = (
	derivedmetrictypesPostablePreviewDTO?: BodyType<DerivedmetrictypesPostablePreviewDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<PreviewDerivedMetric200>({
		url: `/api/v2/derived_metrics/preview`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: derivedmetrictypesPostablePreviewDTO,
		signal,
	});
};

export const getPreviewDerivedMetricMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof previewDerivedMetric>>,
		TError,
		{ data?: BodyType<DerivedmetrictypesPostablePreviewDTO> },
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof previewDerivedMetric>>,
	TError,
	{ data?: BodyType<DerivedmetrictypesPostablePreviewDTO> },
	TContext
> => {
	const mutationKey = ['previewDerivedMetric'];
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof previewDerivedMetric>>,
		{ data?: BodyType<DerivedmetrictypesPostablePreviewDTO> }
	> = (props) => {
		const { data } = props ?? {};

		return previewDerivedMetric(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type PreviewDerivedMetricMutationResult = NonNullable<
	Awaited<ReturnType<typeof previewDerivedMetric>>
>;
export type PreviewDerivedMetricMutationBody =
	| BodyType<DerivedmetrictypesPostablePreviewDTO>
	| undefined;
export type PreviewDerivedMetricMutationError =
	ErrorType<RenderErrorResponseDTO>;

/**
 * @summary Preview derived metric label combinations
 */
export const usePreviewDerivedMetric = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof previewDerivedMetric>>,
		TError,
		{ data?: BodyType<DerivedmetrictypesPostablePreviewDTO> },
		TContext
	>;
}): UseMutationResult<
	Awaited<ReturnType<typeof previewDerivedMetric>>,
	TError,
	{ data?: BodyType<DerivedmetrictypesPostablePreviewDTO> },
	TContext
> => {
	return useMutation(getPreviewDerivedMetricMutationOptions(options));
};
