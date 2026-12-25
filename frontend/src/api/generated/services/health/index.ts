/**
 * ! Do not edit manually
 * * The file has been auto-generated using Orval for SigNoz
 * * regenerate with 'pnpm generate:api'
 * SigNoz
 */
import { useQuery } from '@tanstack/react-query';
import type {
	DataTag,
	DefinedInitialDataOptions,
	DefinedUseQueryResult,
	InvalidateOptions,
	QueryClient,
	QueryFunction,
	QueryKey,
	UndefinedInitialDataOptions,
	UseQueryOptions,
	UseQueryResult,
} from '@tanstack/react-query';

import type {
	Healthz200,
	Healthz503,
	Livez200,
	Readyz200,
	Readyz503,
	RenderErrorResponseDTO,
} from '../sigNoz.schemas';

import { GeneratedAPIInstance } from '../../../generatedAPIInstance';
import type { ErrorType } from '../../../generatedAPIInstance';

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
 * @summary Health check
 */
export const healthz = (signal?: AbortSignal) => {
	return GeneratedAPIInstance<Healthz200>({
		url: `/api/v2/healthz`,
		method: 'GET',
		signal,
	});
};

export const getHealthzQueryKey = () => {
	const queryKey = [`/api/v2/healthz`] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof healthz>>,
		ErrorType<Healthz503>
	>;
};

export const getHealthzQueryOptions = <
	TData = Awaited<ReturnType<typeof healthz>>,
	TError = ErrorType<Healthz503>,
>(options?: {
	query?: Partial<
		UseQueryOptions<Awaited<ReturnType<typeof healthz>>, TError, TData>
	>;
}) => {
	const { query: queryOptions } = options ?? {};

	const queryKey = queryOptions?.queryKey ?? getHealthzQueryKey();

	const queryFn: QueryFunction<Awaited<ReturnType<typeof healthz>>> = ({
		signal,
	}) => healthz(signal);

	return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
		Awaited<ReturnType<typeof healthz>>,
		TError,
		TData
	> & {
		queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof healthz>>, TError>;
	};
};

export type HealthzQueryResult = NonNullable<
	Awaited<ReturnType<typeof healthz>>
>;
export type HealthzQueryError = ErrorType<Healthz503>;

/** @summary Health check */
export function useHealthz<
	TData = Awaited<ReturnType<typeof healthz>>,
	TError = ErrorType<Healthz503>,
>(
	options: {
		query: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof healthz>>, TError, TData>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof healthz>>,
					TError,
					Awaited<ReturnType<typeof healthz>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof healthz>>, TError>;
};
/** @summary Health check */
export function useHealthz<
	TData = Awaited<ReturnType<typeof healthz>>,
	TError = ErrorType<Healthz503>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof healthz>>, TError, TData>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof healthz>>,
					TError,
					Awaited<ReturnType<typeof healthz>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof healthz>>, TError>;
};
/** @summary Health check */
export function useHealthz<
	TData = Awaited<ReturnType<typeof healthz>>,
	TError = ErrorType<Healthz503>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof healthz>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof healthz>>, TError>;
};
/** @summary Health check */
export function useHealthz<
	TData = Awaited<ReturnType<typeof healthz>>,
	TError = ErrorType<Healthz503>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof healthz>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof healthz>>, TError>;
} {
	const queryOptions = getHealthzQueryOptions(options);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof healthz>>, TError>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useHealthz} query
 */
export const invalidateHealthz = async (
	queryClient: QueryClient,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getHealthzQueryKey() },
		options,
	);

	return queryClient;
};

/**
 * @summary Liveness check
 */
export const livez = (signal?: AbortSignal) => {
	return GeneratedAPIInstance<Livez200>({
		url: `/api/v2/livez`,
		method: 'GET',
		signal,
	});
};

export const getLivezQueryKey = () => {
	const queryKey = [`/api/v2/livez`] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof livez>>,
		ErrorType<RenderErrorResponseDTO>
	>;
};

export const getLivezQueryOptions = <
	TData = Awaited<ReturnType<typeof livez>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(options?: {
	query?: Partial<
		UseQueryOptions<Awaited<ReturnType<typeof livez>>, TError, TData>
	>;
}) => {
	const { query: queryOptions } = options ?? {};

	const queryKey = queryOptions?.queryKey ?? getLivezQueryKey();

	const queryFn: QueryFunction<Awaited<ReturnType<typeof livez>>> = ({
		signal,
	}) => livez(signal);

	return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
		Awaited<ReturnType<typeof livez>>,
		TError,
		TData
	> & { queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof livez>>, TError> };
};

export type LivezQueryResult = NonNullable<Awaited<ReturnType<typeof livez>>>;
export type LivezQueryError = ErrorType<RenderErrorResponseDTO>;

/** @summary Liveness check */
export function useLivez<
	TData = Awaited<ReturnType<typeof livez>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	options: {
		query: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof livez>>, TError, TData>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof livez>>,
					TError,
					Awaited<ReturnType<typeof livez>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof livez>>, TError>;
};
/** @summary Liveness check */
export function useLivez<
	TData = Awaited<ReturnType<typeof livez>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof livez>>, TError, TData>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof livez>>,
					TError,
					Awaited<ReturnType<typeof livez>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof livez>>, TError>;
};
/** @summary Liveness check */
export function useLivez<
	TData = Awaited<ReturnType<typeof livez>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof livez>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof livez>>, TError>;
};
/** @summary Liveness check */
export function useLivez<
	TData = Awaited<ReturnType<typeof livez>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof livez>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof livez>>, TError>;
} {
	const queryOptions = getLivezQueryOptions(options);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & { queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof livez>>, TError> };

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useLivez} query
 */
export const invalidateLivez = async (
	queryClient: QueryClient,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries({ queryKey: getLivezQueryKey() }, options);

	return queryClient;
};

/**
 * @summary Readiness check
 */
export const readyz = (signal?: AbortSignal) => {
	return GeneratedAPIInstance<Readyz200>({
		url: `/api/v2/readyz`,
		method: 'GET',
		signal,
	});
};

export const getReadyzQueryKey = () => {
	const queryKey = [`/api/v2/readyz`] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof readyz>>,
		ErrorType<Readyz503>
	>;
};

export const getReadyzQueryOptions = <
	TData = Awaited<ReturnType<typeof readyz>>,
	TError = ErrorType<Readyz503>,
>(options?: {
	query?: Partial<
		UseQueryOptions<Awaited<ReturnType<typeof readyz>>, TError, TData>
	>;
}) => {
	const { query: queryOptions } = options ?? {};

	const queryKey = queryOptions?.queryKey ?? getReadyzQueryKey();

	const queryFn: QueryFunction<Awaited<ReturnType<typeof readyz>>> = ({
		signal,
	}) => readyz(signal);

	return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
		Awaited<ReturnType<typeof readyz>>,
		TError,
		TData
	> & {
		queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof readyz>>, TError>;
	};
};

export type ReadyzQueryResult = NonNullable<Awaited<ReturnType<typeof readyz>>>;
export type ReadyzQueryError = ErrorType<Readyz503>;

/** @summary Readiness check */
export function useReadyz<
	TData = Awaited<ReturnType<typeof readyz>>,
	TError = ErrorType<Readyz503>,
>(
	options: {
		query: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof readyz>>, TError, TData>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof readyz>>,
					TError,
					Awaited<ReturnType<typeof readyz>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof readyz>>, TError>;
};
/** @summary Readiness check */
export function useReadyz<
	TData = Awaited<ReturnType<typeof readyz>>,
	TError = ErrorType<Readyz503>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof readyz>>, TError, TData>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof readyz>>,
					TError,
					Awaited<ReturnType<typeof readyz>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof readyz>>, TError>;
};
/** @summary Readiness check */
export function useReadyz<
	TData = Awaited<ReturnType<typeof readyz>>,
	TError = ErrorType<Readyz503>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof readyz>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof readyz>>, TError>;
};
/** @summary Readiness check */
export function useReadyz<
	TData = Awaited<ReturnType<typeof readyz>>,
	TError = ErrorType<Readyz503>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof readyz>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof readyz>>, TError>;
} {
	const queryOptions = getReadyzQueryOptions(options);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<QueryKey, Awaited<ReturnType<typeof readyz>>, TError>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useReadyz} query
 */
export const invalidateReadyz = async (
	queryClient: QueryClient,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getReadyzQueryKey() },
		options,
	);

	return queryClient;
};
