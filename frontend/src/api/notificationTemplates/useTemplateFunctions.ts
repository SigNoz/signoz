import { GeneratedAPIInstance } from 'api/generatedAPIInstance';
import { useQuery, type UseQueryResult } from 'react-query';

import type { ApiEnvelope, TemplateFunction } from './types';

export const TEMPLATE_FUNCTIONS_URL = '/api/v2/template_functions';

/** Shaped like the orval hook the API will generate, which replaces it. */
export const useTemplateFunctions = (): UseQueryResult<
	ApiEnvelope<TemplateFunction[]>,
	Error
> =>
	useQuery({
		queryKey: [TEMPLATE_FUNCTIONS_URL],
		queryFn: ({ signal }) =>
			GeneratedAPIInstance<ApiEnvelope<TemplateFunction[]>>({
				url: TEMPLATE_FUNCTIONS_URL,
				method: 'GET',
				signal,
			}),
		staleTime: Infinity,
	});
