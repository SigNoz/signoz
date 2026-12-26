/**
 * ! Do not edit manually
 * * The file has been auto-generated using Orval for SigNoz
 * * regenerate with 'pnpm generate:api'
 * SigNoz
 */
import { useMutation } from '@tanstack/react-query';
import type {
	MutationFunction,
	QueryClient,
	UseMutationOptions,
	UseMutationResult,
} from '@tanstack/react-query';

import type {
	QueryRangePreviewV5200,
	QueryRangePreviewV5Params,
	QueryRangeV5200,
	QueryVariableValues200,
	Querybuildertypesv5QueryRangeRequestDTO,
	Querybuildertypesv5VariableValuesRequestDTO,
	RenderErrorResponseDTO,
	ReplaceVariables200,
} from '../sigNoz.schemas';

import { GeneratedAPIInstance } from '../../../generatedAPIInstance';
import type { ErrorType, BodyType } from '../../../generatedAPIInstance';

/**
 * Execute the ClickHouse SQL of a query variable and return its values. Every cell of the result becomes one value.
 * @summary Query variable values
 */
export const queryVariableValues = (
	querybuildertypesv5VariableValuesRequestDTO?: BodyType<Querybuildertypesv5VariableValuesRequestDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<QueryVariableValues200>({
		url: `/api/v2/variables/query`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: querybuildertypesv5VariableValuesRequestDTO,
		signal,
	});
};

export const getQueryVariableValuesMutationKey = () =>
	['queryVariableValues'] as const;

export const getQueryVariableValuesMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof queryVariableValues>>,
		TError,
		QueryVariableValuesMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof queryVariableValues>>,
	TError,
	QueryVariableValuesMutationVariables,
	TContext
> => {
	const mutationKey = getQueryVariableValuesMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof queryVariableValues>>,
		QueryVariableValuesMutationVariables
	> = (props) => {
		const { data } = props ?? {};

		return queryVariableValues(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type QueryVariableValuesMutationResult = NonNullable<
	Awaited<ReturnType<typeof queryVariableValues>>
>;
export type QueryVariableValuesMutationBody =
	| BodyType<Querybuildertypesv5VariableValuesRequestDTO>
	| undefined;
export type QueryVariableValuesMutationError =
	ErrorType<RenderErrorResponseDTO>;
export type QueryVariableValuesMutationVariables = {
	data?: BodyType<Querybuildertypesv5VariableValuesRequestDTO>;
};

/**
 * Execute the ClickHouse SQL of a query variable and return its values. Every cell of the result becomes one value.
 * @summary Query variable values
 */
export const useQueryVariableValues = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof queryVariableValues>>,
			TError,
			QueryVariableValuesMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof queryVariableValues>>,
	TError,
	QueryVariableValuesMutationVariables,
	TContext
> => {
	return useMutation(
		getQueryVariableValuesMutationOptions(options),
		queryClient,
	);
};
/**
 * Execute a composite query over a time range. Supports builder queries (traces, logs, metrics), formulas, trace operators, PromQL, and ClickHouse SQL.
 * @summary Query range
 */
export const queryRangeV5 = (
	querybuildertypesv5QueryRangeRequestDTO?: BodyType<Querybuildertypesv5QueryRangeRequestDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<QueryRangeV5200>({
		url: `/api/v5/query_range`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: querybuildertypesv5QueryRangeRequestDTO,
		signal,
	});
};

export const getQueryRangeV5MutationKey = () => ['queryRangeV5'] as const;

export const getQueryRangeV5MutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof queryRangeV5>>,
		TError,
		QueryRangeV5MutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof queryRangeV5>>,
	TError,
	QueryRangeV5MutationVariables,
	TContext
> => {
	const mutationKey = getQueryRangeV5MutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof queryRangeV5>>,
		QueryRangeV5MutationVariables
	> = (props) => {
		const { data } = props ?? {};

		return queryRangeV5(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type QueryRangeV5MutationResult = NonNullable<
	Awaited<ReturnType<typeof queryRangeV5>>
>;
export type QueryRangeV5MutationBody =
	| BodyType<Querybuildertypesv5QueryRangeRequestDTO>
	| undefined;
export type QueryRangeV5MutationError = ErrorType<RenderErrorResponseDTO>;
export type QueryRangeV5MutationVariables = {
	data?: BodyType<Querybuildertypesv5QueryRangeRequestDTO>;
};

/**
 * Execute a composite query over a time range. Supports builder queries (traces, logs, metrics), formulas, trace operators, PromQL, and ClickHouse SQL.
 * @summary Query range
 */
export const useQueryRangeV5 = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof queryRangeV5>>,
			TError,
			QueryRangeV5MutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof queryRangeV5>>,
	TError,
	QueryRangeV5MutationVariables,
	TContext
> => {
	return useMutation(getQueryRangeV5MutationOptions(options), queryClient);
};
/**
 * Validate a composite query without executing it. Accepts the same payload as the query range endpoint. By default (verbose=true) returns, for each query, the rendered underlying ClickHouse statement(s) with each statement's EXPLAIN ESTIMATE (per-table parts/rows/marks) and granule index analysis (candidate/surviving granules and the per-index pruning funnel). Pass ?verbose=false for the lightweight per-query verdict (valid/error/warnings) with no rendered SQL and no ClickHouse round trips. Intended for agentic/dry-run consumption: per-query errors are reported in the response rather than failing the whole request.
 * @summary Query range preview
 */
export const queryRangePreviewV5 = (
	querybuildertypesv5QueryRangeRequestDTO?: BodyType<Querybuildertypesv5QueryRangeRequestDTO>,
	params?: QueryRangePreviewV5Params,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<QueryRangePreviewV5200>({
		url: `/api/v5/query_range/preview`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: querybuildertypesv5QueryRangeRequestDTO,
		params,
		signal,
	});
};

export const getQueryRangePreviewV5MutationKey = () =>
	['queryRangePreviewV5'] as const;

export const getQueryRangePreviewV5MutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof queryRangePreviewV5>>,
		TError,
		QueryRangePreviewV5MutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof queryRangePreviewV5>>,
	TError,
	QueryRangePreviewV5MutationVariables,
	TContext
> => {
	const mutationKey = getQueryRangePreviewV5MutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof queryRangePreviewV5>>,
		QueryRangePreviewV5MutationVariables
	> = (props) => {
		const { data, params } = props ?? {};

		return queryRangePreviewV5(data, params);
	};

	return { mutationFn, ...mutationOptions };
};

export type QueryRangePreviewV5MutationResult = NonNullable<
	Awaited<ReturnType<typeof queryRangePreviewV5>>
>;
export type QueryRangePreviewV5MutationBody =
	| BodyType<Querybuildertypesv5QueryRangeRequestDTO>
	| undefined;
export type QueryRangePreviewV5MutationError =
	ErrorType<RenderErrorResponseDTO>;
export type QueryRangePreviewV5MutationVariables = {
	data?: BodyType<Querybuildertypesv5QueryRangeRequestDTO>;
	params?: QueryRangePreviewV5Params;
};

/**
 * Validate a composite query without executing it. Accepts the same payload as the query range endpoint. By default (verbose=true) returns, for each query, the rendered underlying ClickHouse statement(s) with each statement's EXPLAIN ESTIMATE (per-table parts/rows/marks) and granule index analysis (candidate/surviving granules and the per-index pruning funnel). Pass ?verbose=false for the lightweight per-query verdict (valid/error/warnings) with no rendered SQL and no ClickHouse round trips. Intended for agentic/dry-run consumption: per-query errors are reported in the response rather than failing the whole request.
 * @summary Query range preview
 */
export const useQueryRangePreviewV5 = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof queryRangePreviewV5>>,
			TError,
			QueryRangePreviewV5MutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof queryRangePreviewV5>>,
	TError,
	QueryRangePreviewV5MutationVariables,
	TContext
> => {
	return useMutation(
		getQueryRangePreviewV5MutationOptions(options),
		queryClient,
	);
};
/**
 * Replace variables in a query
 * @summary Replace variables
 */
export const replaceVariables = (
	querybuildertypesv5QueryRangeRequestDTO?: BodyType<Querybuildertypesv5QueryRangeRequestDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<ReplaceVariables200>({
		url: `/api/v5/substitute_vars`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		data: querybuildertypesv5QueryRangeRequestDTO,
		signal,
	});
};

export const getReplaceVariablesMutationKey = () =>
	['replaceVariables'] as const;

export const getReplaceVariablesMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof replaceVariables>>,
		TError,
		ReplaceVariablesMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof replaceVariables>>,
	TError,
	ReplaceVariablesMutationVariables,
	TContext
> => {
	const mutationKey = getReplaceVariablesMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof replaceVariables>>,
		ReplaceVariablesMutationVariables
	> = (props) => {
		const { data } = props ?? {};

		return replaceVariables(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type ReplaceVariablesMutationResult = NonNullable<
	Awaited<ReturnType<typeof replaceVariables>>
>;
export type ReplaceVariablesMutationBody =
	| BodyType<Querybuildertypesv5QueryRangeRequestDTO>
	| undefined;
export type ReplaceVariablesMutationError = ErrorType<RenderErrorResponseDTO>;
export type ReplaceVariablesMutationVariables = {
	data?: BodyType<Querybuildertypesv5QueryRangeRequestDTO>;
};

/**
 * Replace variables in a query
 * @summary Replace variables
 */
export const useReplaceVariables = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof replaceVariables>>,
			TError,
			ReplaceVariablesMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof replaceVariables>>,
	TError,
	ReplaceVariablesMutationVariables,
	TContext
> => {
	return useMutation(getReplaceVariablesMutationOptions(options), queryClient);
};
