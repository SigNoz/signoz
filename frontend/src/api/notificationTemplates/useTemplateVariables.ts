import { GeneratedAPIInstance } from 'api/generatedAPIInstance';
import { useQuery, type UseQueryResult } from 'react-query';

import type {
	ApiEnvelope,
	TemplateVariables,
	TemplateVariablesRequest,
} from './types';

export const TEMPLATE_VARIABLES_URL = '/api/v2/rules/editor/template_variables';

/** Shaped like the orval hook the API will generate, which replaces it. */
export const useTemplateVariables = (
	data: TemplateVariablesRequest,
	{ enabled = true }: { enabled?: boolean } = {},
): UseQueryResult<ApiEnvelope<TemplateVariables>, Error> =>
	useQuery({
		// The variables depend on the whole rule: a group-by edit must refetch.
		queryKey: [TEMPLATE_VARIABLES_URL, data],
		queryFn: ({ signal }) =>
			GeneratedAPIInstance<ApiEnvelope<TemplateVariables>>({
				url: TEMPLATE_VARIABLES_URL,
				method: 'POST',
				data,
				signal,
			}),
		enabled,
		keepPreviousData: true,
		staleTime: Infinity,
	});
