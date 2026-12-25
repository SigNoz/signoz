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
	DeleteLLMPricingRulePathParameters,
	GetLLMPricingRule200,
	GetLLMPricingRulePathParameters,
	ListLLMPricingRules200,
	ListLLMPricingRulesParams,
	ListUnmappedLLMModels200,
	LlmpricingruletypesUpdatableLLMPricingRulesDTO,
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
 * Returns all LLM pricing rules for the authenticated org, with pagination.
 * @summary List pricing rules
 */
export const listLLMPricingRules = (
	params?: ListLLMPricingRulesParams,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<ListLLMPricingRules200>({
		url: `/api/v1/llm_pricing_rules`,
		method: 'GET',
		params,
		signal,
	});
};

export const getListLLMPricingRulesQueryKey = (
	params?: ListLLMPricingRulesParams,
) => {
	const queryKey = [
		`/api/v1/llm_pricing_rules`,
		...(params ? [params] : []),
	] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof listLLMPricingRules>>,
		ErrorType<RenderErrorResponseDTO>
	>;
};

export const getListLLMPricingRulesQueryOptions = <
	TData = Awaited<ReturnType<typeof listLLMPricingRules>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListLLMPricingRulesParams,
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof listLLMPricingRules>>,
				TError,
				TData
			>
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey =
		queryOptions?.queryKey ?? getListLLMPricingRulesQueryKey(params);

	const queryFn: QueryFunction<
		Awaited<ReturnType<typeof listLLMPricingRules>>
	> = ({ signal }) => listLLMPricingRules(params, signal);

	return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
		Awaited<ReturnType<typeof listLLMPricingRules>>,
		TError,
		TData
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof listLLMPricingRules>>,
			TError
		>;
	};
};

export type ListLLMPricingRulesQueryResult = NonNullable<
	Awaited<ReturnType<typeof listLLMPricingRules>>
>;
export type ListLLMPricingRulesQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * Returns all LLM pricing rules for the authenticated org, with pagination.
 * @summary List pricing rules
 */
export function useListLLMPricingRules<
	TData = Awaited<ReturnType<typeof listLLMPricingRules>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params: undefined | ListLLMPricingRulesParams,
	options: {
		query: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof listLLMPricingRules>>,
				TError,
				TData
			>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof listLLMPricingRules>>,
					TError,
					Awaited<ReturnType<typeof listLLMPricingRules>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listLLMPricingRules>>,
		TError
	>;
};
/**
 * Returns all LLM pricing rules for the authenticated org, with pagination.
 * @summary List pricing rules
 */
export function useListLLMPricingRules<
	TData = Awaited<ReturnType<typeof listLLMPricingRules>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListLLMPricingRulesParams,
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof listLLMPricingRules>>,
				TError,
				TData
			>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof listLLMPricingRules>>,
					TError,
					Awaited<ReturnType<typeof listLLMPricingRules>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listLLMPricingRules>>,
		TError
	>;
};
/**
 * Returns all LLM pricing rules for the authenticated org, with pagination.
 * @summary List pricing rules
 */
export function useListLLMPricingRules<
	TData = Awaited<ReturnType<typeof listLLMPricingRules>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListLLMPricingRulesParams,
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof listLLMPricingRules>>,
				TError,
				TData
			>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listLLMPricingRules>>,
		TError
	>;
};
/**
 * Returns all LLM pricing rules for the authenticated org, with pagination.
 * @summary List pricing rules
 */
export function useListLLMPricingRules<
	TData = Awaited<ReturnType<typeof listLLMPricingRules>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	params?: ListLLMPricingRulesParams,
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof listLLMPricingRules>>,
				TError,
				TData
			>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listLLMPricingRules>>,
		TError
	>;
} {
	const queryOptions = getListLLMPricingRulesQueryOptions(params, options);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof listLLMPricingRules>>,
			TError
		>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useListLLMPricingRules} query
 */
export const invalidateListLLMPricingRules = async (
	queryClient: QueryClient,
	params?: ListLLMPricingRulesParams,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getListLLMPricingRulesQueryKey(params) },
		options,
	);

	return queryClient;
};

/**
 * Single write endpoint used by both the user and the Zeus sync job. Rules without isOverride are matched by sourceId and override rows (is_override=true) are skipped. Rules with isOverride are matched by id and inserted when new.
 * @summary Create or update pricing rules
 */
export const createOrUpdateLLMPricingRules = (
	llmpricingruletypesUpdatableLLMPricingRulesDTO?: BodyType<LlmpricingruletypesUpdatableLLMPricingRulesDTO>,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<void>({
		url: `/api/v1/llm_pricing_rules`,
		method: 'PUT',
		headers: { 'Content-Type': 'application/json' },
		data: llmpricingruletypesUpdatableLLMPricingRulesDTO,
		signal,
	});
};

export const getCreateOrUpdateLLMPricingRulesMutationKey = () =>
	['createOrUpdateLLMPricingRules'] as const;

export const getCreateOrUpdateLLMPricingRulesMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof createOrUpdateLLMPricingRules>>,
		TError,
		CreateOrUpdateLLMPricingRulesMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof createOrUpdateLLMPricingRules>>,
	TError,
	CreateOrUpdateLLMPricingRulesMutationVariables,
	TContext
> => {
	const mutationKey = getCreateOrUpdateLLMPricingRulesMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof createOrUpdateLLMPricingRules>>,
		CreateOrUpdateLLMPricingRulesMutationVariables
	> = (props) => {
		const { data } = props ?? {};

		return createOrUpdateLLMPricingRules(data);
	};

	return { mutationFn, ...mutationOptions };
};

export type CreateOrUpdateLLMPricingRulesMutationResult = NonNullable<
	Awaited<ReturnType<typeof createOrUpdateLLMPricingRules>>
>;
export type CreateOrUpdateLLMPricingRulesMutationBody =
	| BodyType<LlmpricingruletypesUpdatableLLMPricingRulesDTO>
	| undefined;
export type CreateOrUpdateLLMPricingRulesMutationError =
	ErrorType<RenderErrorResponseDTO>;
export type CreateOrUpdateLLMPricingRulesMutationVariables = {
	data?: BodyType<LlmpricingruletypesUpdatableLLMPricingRulesDTO>;
};

/**
 * Single write endpoint used by both the user and the Zeus sync job. Rules without isOverride are matched by sourceId and override rows (is_override=true) are skipped. Rules with isOverride are matched by id and inserted when new.
 * @summary Create or update pricing rules
 */
export const useCreateOrUpdateLLMPricingRules = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof createOrUpdateLLMPricingRules>>,
			TError,
			CreateOrUpdateLLMPricingRulesMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof createOrUpdateLLMPricingRules>>,
	TError,
	CreateOrUpdateLLMPricingRulesMutationVariables,
	TContext
> => {
	return useMutation(
		getCreateOrUpdateLLMPricingRulesMutationOptions(options),
		queryClient,
	);
};
/**
 * Hard-deletes a pricing rule. If auto-synced, it will be recreated on the next sync cycle.
 * @summary Delete a pricing rule
 */
export const deleteLLMPricingRule = (
	{ id }: DeleteLLMPricingRulePathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<void>({
		url: `/api/v1/llm_pricing_rules/${id}`,
		method: 'DELETE',
		signal,
	});
};

export const getDeleteLLMPricingRuleMutationKey = () =>
	['deleteLLMPricingRule'] as const;

export const getDeleteLLMPricingRuleMutationOptions = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(options?: {
	mutation?: UseMutationOptions<
		Awaited<ReturnType<typeof deleteLLMPricingRule>>,
		TError,
		DeleteLLMPricingRuleMutationVariables,
		TContext
	>;
}): UseMutationOptions<
	Awaited<ReturnType<typeof deleteLLMPricingRule>>,
	TError,
	DeleteLLMPricingRuleMutationVariables,
	TContext
> => {
	const mutationKey = getDeleteLLMPricingRuleMutationKey();
	const { mutation: mutationOptions } = options
		? options.mutation &&
			'mutationKey' in options.mutation &&
			options.mutation.mutationKey
			? options
			: { ...options, mutation: { ...options.mutation, mutationKey } }
		: { mutation: { mutationKey } };

	const mutationFn: MutationFunction<
		Awaited<ReturnType<typeof deleteLLMPricingRule>>,
		DeleteLLMPricingRuleMutationVariables
	> = (props) => {
		const { pathParams } = props ?? {};

		return deleteLLMPricingRule(pathParams);
	};

	return { mutationFn, ...mutationOptions };
};

export type DeleteLLMPricingRuleMutationResult = NonNullable<
	Awaited<ReturnType<typeof deleteLLMPricingRule>>
>;

export type DeleteLLMPricingRuleMutationError =
	ErrorType<RenderErrorResponseDTO>;
export type DeleteLLMPricingRuleMutationVariables = {
	pathParams: DeleteLLMPricingRulePathParameters;
};

/**
 * Hard-deletes a pricing rule. If auto-synced, it will be recreated on the next sync cycle.
 * @summary Delete a pricing rule
 */
export const useDeleteLLMPricingRule = <
	TError = ErrorType<RenderErrorResponseDTO>,
	TContext = unknown,
>(
	options?: {
		mutation?: UseMutationOptions<
			Awaited<ReturnType<typeof deleteLLMPricingRule>>,
			TError,
			DeleteLLMPricingRuleMutationVariables,
			TContext
		>;
	},
	queryClient?: QueryClient,
): UseMutationResult<
	Awaited<ReturnType<typeof deleteLLMPricingRule>>,
	TError,
	DeleteLLMPricingRuleMutationVariables,
	TContext
> => {
	return useMutation(
		getDeleteLLMPricingRuleMutationOptions(options),
		queryClient,
	);
};
/**
 * Returns a single LLM pricing rule by ID.
 * @summary Get a pricing rule
 */
export const getLLMPricingRule = (
	{ id }: GetLLMPricingRulePathParameters,
	signal?: AbortSignal,
) => {
	return GeneratedAPIInstance<GetLLMPricingRule200>({
		url: `/api/v1/llm_pricing_rules/${id}`,
		method: 'GET',
		signal,
	});
};

export const getGetLLMPricingRuleQueryKey = ({
	id,
}: GetLLMPricingRulePathParameters) => {
	const queryKey = [`/api/v1/llm_pricing_rules/${id}`] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof getLLMPricingRule>>,
		ErrorType<RenderErrorResponseDTO>
	>;
};

export const getGetLLMPricingRuleQueryOptions = <
	TData = Awaited<ReturnType<typeof getLLMPricingRule>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ id }: GetLLMPricingRulePathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getLLMPricingRule>>, TError, TData>
		>;
	},
) => {
	const { query: queryOptions } = options ?? {};

	const queryKey =
		queryOptions?.queryKey ?? getGetLLMPricingRuleQueryKey({ id });

	const queryFn: QueryFunction<
		Awaited<ReturnType<typeof getLLMPricingRule>>
	> = ({ signal }) => getLLMPricingRule({ id }, signal);

	return {
		queryKey,
		queryFn,
		enabled: id !== null && id !== undefined,
		...queryOptions,
	} as UseQueryOptions<
		Awaited<ReturnType<typeof getLLMPricingRule>>,
		TError,
		TData
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getLLMPricingRule>>,
			TError
		>;
	};
};

export type GetLLMPricingRuleQueryResult = NonNullable<
	Awaited<ReturnType<typeof getLLMPricingRule>>
>;
export type GetLLMPricingRuleQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * Returns a single LLM pricing rule by ID.
 * @summary Get a pricing rule
 */
export function useGetLLMPricingRule<
	TData = Awaited<ReturnType<typeof getLLMPricingRule>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetLLMPricingRulePathParameters,
	options: {
		query: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getLLMPricingRule>>, TError, TData>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof getLLMPricingRule>>,
					TError,
					Awaited<ReturnType<typeof getLLMPricingRule>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getLLMPricingRule>>,
		TError
	>;
};
/**
 * Returns a single LLM pricing rule by ID.
 * @summary Get a pricing rule
 */
export function useGetLLMPricingRule<
	TData = Awaited<ReturnType<typeof getLLMPricingRule>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetLLMPricingRulePathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getLLMPricingRule>>, TError, TData>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof getLLMPricingRule>>,
					TError,
					Awaited<ReturnType<typeof getLLMPricingRule>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getLLMPricingRule>>,
		TError
	>;
};
/**
 * Returns a single LLM pricing rule by ID.
 * @summary Get a pricing rule
 */
export function useGetLLMPricingRule<
	TData = Awaited<ReturnType<typeof getLLMPricingRule>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	pathParams: GetLLMPricingRulePathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getLLMPricingRule>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getLLMPricingRule>>,
		TError
	>;
};
/**
 * Returns a single LLM pricing rule by ID.
 * @summary Get a pricing rule
 */
export function useGetLLMPricingRule<
	TData = Awaited<ReturnType<typeof getLLMPricingRule>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	{ id }: GetLLMPricingRulePathParameters,
	options?: {
		query?: Partial<
			UseQueryOptions<Awaited<ReturnType<typeof getLLMPricingRule>>, TError, TData>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof getLLMPricingRule>>,
		TError
	>;
} {
	const queryOptions = getGetLLMPricingRuleQueryOptions({ id }, options);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof getLLMPricingRule>>,
			TError
		>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useGetLLMPricingRule} query
 */
export const invalidateGetLLMPricingRule = async (
	queryClient: QueryClient,
	{ id }: GetLLMPricingRulePathParameters,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getGetLLMPricingRuleQueryKey({ id }) },
		options,
	);

	return queryClient;
};

/**
 * Returns models seen in the last hour of trace data (gen_ai.request.model) that no pricing rule pattern matches, so the user can add them to an existing rule or create a new one.
 * @summary List unmapped models
 */
export const listUnmappedLLMModels = (signal?: AbortSignal) => {
	return GeneratedAPIInstance<ListUnmappedLLMModels200>({
		url: `/api/v1/llm_pricing_rules/unmapped_models`,
		method: 'GET',
		signal,
	});
};

export const getListUnmappedLLMModelsQueryKey = () => {
	const queryKey = [`/api/v1/llm_pricing_rules/unmapped_models`] as const;
	return queryKey as DataTag<
		typeof queryKey,
		Awaited<ReturnType<typeof listUnmappedLLMModels>>,
		ErrorType<RenderErrorResponseDTO>
	>;
};

export const getListUnmappedLLMModelsQueryOptions = <
	TData = Awaited<ReturnType<typeof listUnmappedLLMModels>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(options?: {
	query?: Partial<
		UseQueryOptions<
			Awaited<ReturnType<typeof listUnmappedLLMModels>>,
			TError,
			TData
		>
	>;
}) => {
	const { query: queryOptions } = options ?? {};

	const queryKey = queryOptions?.queryKey ?? getListUnmappedLLMModelsQueryKey();

	const queryFn: QueryFunction<
		Awaited<ReturnType<typeof listUnmappedLLMModels>>
	> = ({ signal }) => listUnmappedLLMModels(signal);

	return { queryKey, queryFn, ...queryOptions } as UseQueryOptions<
		Awaited<ReturnType<typeof listUnmappedLLMModels>>,
		TError,
		TData
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof listUnmappedLLMModels>>,
			TError
		>;
	};
};

export type ListUnmappedLLMModelsQueryResult = NonNullable<
	Awaited<ReturnType<typeof listUnmappedLLMModels>>
>;
export type ListUnmappedLLMModelsQueryError = ErrorType<RenderErrorResponseDTO>;

/**
 * Returns models seen in the last hour of trace data (gen_ai.request.model) that no pricing rule pattern matches, so the user can add them to an existing rule or create a new one.
 * @summary List unmapped models
 */
export function useListUnmappedLLMModels<
	TData = Awaited<ReturnType<typeof listUnmappedLLMModels>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	options: {
		query: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof listUnmappedLLMModels>>,
				TError,
				TData
			>
		> &
			Pick<
				DefinedInitialDataOptions<
					Awaited<ReturnType<typeof listUnmappedLLMModels>>,
					TError,
					Awaited<ReturnType<typeof listUnmappedLLMModels>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): DefinedUseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listUnmappedLLMModels>>,
		TError
	>;
};
/**
 * Returns models seen in the last hour of trace data (gen_ai.request.model) that no pricing rule pattern matches, so the user can add them to an existing rule or create a new one.
 * @summary List unmapped models
 */
export function useListUnmappedLLMModels<
	TData = Awaited<ReturnType<typeof listUnmappedLLMModels>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof listUnmappedLLMModels>>,
				TError,
				TData
			>
		> &
			Pick<
				UndefinedInitialDataOptions<
					Awaited<ReturnType<typeof listUnmappedLLMModels>>,
					TError,
					Awaited<ReturnType<typeof listUnmappedLLMModels>>
				>,
				'initialData'
			>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listUnmappedLLMModels>>,
		TError
	>;
};
/**
 * Returns models seen in the last hour of trace data (gen_ai.request.model) that no pricing rule pattern matches, so the user can add them to an existing rule or create a new one.
 * @summary List unmapped models
 */
export function useListUnmappedLLMModels<
	TData = Awaited<ReturnType<typeof listUnmappedLLMModels>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof listUnmappedLLMModels>>,
				TError,
				TData
			>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listUnmappedLLMModels>>,
		TError
	>;
};
/**
 * Returns models seen in the last hour of trace data (gen_ai.request.model) that no pricing rule pattern matches, so the user can add them to an existing rule or create a new one.
 * @summary List unmapped models
 */
export function useListUnmappedLLMModels<
	TData = Awaited<ReturnType<typeof listUnmappedLLMModels>>,
	TError = ErrorType<RenderErrorResponseDTO>,
>(
	options?: {
		query?: Partial<
			UseQueryOptions<
				Awaited<ReturnType<typeof listUnmappedLLMModels>>,
				TError,
				TData
			>
		>;
	},
	queryClient?: QueryClient,
): UseQueryResult<TData, TError> & {
	queryKey: DataTag<
		QueryKey,
		Awaited<ReturnType<typeof listUnmappedLLMModels>>,
		TError
	>;
} {
	const queryOptions = getListUnmappedLLMModelsQueryOptions(options);

	const query = useQuery(queryOptions, queryClient) as UseQueryResult<
		TData,
		TError
	> & {
		queryKey: DataTag<
			QueryKey,
			Awaited<ReturnType<typeof listUnmappedLLMModels>>,
			TError
		>;
	};

	return withQueryKey(query, queryOptions.queryKey);
}

/**
 * @summary Invalidates the {@link useListUnmappedLLMModels} query
 */
export const invalidateListUnmappedLLMModels = async (
	queryClient: QueryClient,
	options?: InvalidateOptions,
): Promise<QueryClient> => {
	await queryClient.invalidateQueries(
		{ queryKey: getListUnmappedLLMModelsQueryKey() },
		options,
	);

	return queryClient;
};
